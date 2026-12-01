#!/usr/bin/env node
/**
 * Repair a round that got split into pieces (for example when the app signed the golfer out
 * mid-round): join one day's rounds at a course into a single finished round, straight in the
 * database. Every shot is moved as it is, with its swing video, GPS spot and time, and no
 * video file is touched.
 *
 * Run from backend/ where .env has MONGODB_URI (on the server, or locally with the same URI).
 * It only shows the plan unless you add --apply.
 *
 *   node scripts/merge-rounds.js --user test --course "stoneybrook east" --swap 8,9 --missing par=3,strokes=4
 *   node scripts/merge-rounds.js ... --apply
 *
 *   --user     login of the golfer
 *   --course   part of the course name
 *   --date     YYYY-MM-DD to pick the day (default: the latest day at that course)
 *   --swap     8,9 swaps two holes' strokes, putts and shots (par stays with the hole)
 *   --missing  par=3,strokes=4[,putts=2][,hole=5] adds a hole that was played but not logged
 *              (no hole= : the one empty hole on the front nine)
 *   --set      5=6/2[,7=4/1] sets strokes/putts for holes that have shots but no score
 *
 * Before writing, the pieces are saved to scripts/backups/ so the change can be undone.
 */
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const { User, Round } = require('../models');

const argv = process.argv.slice(2);
const flag = (name) => {
    const i = argv.indexOf(`--${name}`);
    return i === -1 ? undefined : argv[i + 1];
};
const APPLY = argv.includes('--apply');
const LOGIN = flag('user');
const COURSE = (flag('course') ?? '').toLowerCase();
const DATE = flag('date');
const SWAP = flag('swap')?.split(',').map(Number);
const MISSING = flag('missing')
    ? Object.fromEntries(flag('missing').split(',').map((kv) => kv.split('=')).map(([k, v]) => [k.trim(), Number(v)]))
    : null;
const SET = Object.fromEntries(
    (flag('set') ?? '').split(',').filter(Boolean).map((e) => {
        const [hole, sp] = e.split('=');
        const [strokes, putts] = sp.split('/').map(Number);
        return [Number(hole), { strokes, putts: putts ?? 0 }];
    })
);

const hasData = (h) => h.strokes != null || h.shots.length > 0;
const videos = (holes) => holes.reduce((n, h) => n + h.shots.filter((s) => s.videoUrl).length, 0);
const day = (d) => new Date(d).toISOString().slice(0, 10);
const time = (d) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
const card = (score) => score.filter(hasData).map((h) =>
    `  Hole ${String(h.holeNumber).padStart(2)} (par ${h.par}): ${h.strokes ?? '–'} strokes, ${h.putts ?? '–'} putts, ` +
    `${h.shots.length} shots${videos([h]) ? `, ${videos([h])} video(s)` : ''}`).join('\n');

async function main() {
    if (!LOGIN || !COURSE) throw new Error('Pass --user <login> and --course "<part of the course name>"');
    if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing from backend/.env');
    await mongoose.connect(process.env.MONGODB_URI);

    const user = await User.findOne({ login: LOGIN });
    if (!user) throw new Error(`No user with login "${LOGIN}"`);

    const atCourse = (await Round.find({ userId: user._id }).sort({ startedAt: 1 }))
        .filter((r) => r.courseName.toLowerCase().includes(COURSE));
    if (!atCourse.length) throw new Error(`No rounds for ${LOGIN} at a course matching "${COURSE}"`);
    const pickDay = DATE ?? day(atCourse.at(-1).startedAt);
    const pieces = atCourse.filter((r) => day(r.startedAt) === pickDay);
    if (new Set(pieces.map((r) => String(r.courseId))).size > 1) throw new Error('Those rounds are at different courses; make --course more exact.');

    console.log(`${pieces.length} round(s) for ${LOGIN} at ${pieces[0].courseName} on ${pickDay} (UTC):`);
    for (const r of pieces) console.log(`\n• started ${time(r.startedAt)}, ${r.status}, id ${r._id}\n${card(r.score) || '  (nothing logged)'}`);

    // The first piece becomes the round; the others' holes are moved into it
    const base = pieces[0];
    const score = base.score.map((h) => h.toObject());
    const from = new Map(score.filter(hasData).map((h) => [h.holeNumber, base]));
    for (const r of pieces.slice(1)) {
        for (const h of r.score.filter(hasData)) {
            const target = score.find((x) => x.holeNumber === h.holeNumber);
            if (!target) throw new Error(`Hole ${h.holeNumber} isn't on the round's scorecard`);
            if (hasData(target)) {
                // Logged twice (restarted mid-hole): keep both sets of shots in order, newer score wins
                console.log(`\n! Hole ${h.holeNumber} is in more than one round; joining its shots and using the later score.`);
                target.shots = [...target.shots, ...h.shots.map((s) => s.toObject())];
                if (h.strokes != null) Object.assign(target, { strokes: h.strokes, putts: h.putts });
            } else {
                Object.assign(target, { strokes: h.strokes, putts: h.putts, shots: h.shots.map((s) => s.toObject()) });
            }
            from.set(h.holeNumber, r);
        }
    }

    if (MISSING) {
        const empty = score.filter((h) => !hasData(h) && (MISSING.hole ? h.holeNumber === MISSING.hole : h.holeNumber <= 9));
        const pick = empty.length === 1 ? empty : empty.filter((h) => h.par === MISSING.par && !h.parEstimated);
        if (pick.length !== 1) {
            throw new Error(`Can't tell which hole is missing (empty: ${empty.map((h) => h.holeNumber).join(', ') || 'none'}). Add hole=N to --missing.`);
        }
        const h = pick[0];
        if (MISSING.par) Object.assign(h, { par: MISSING.par, parEstimated: false });
        Object.assign(h, { strokes: MISSING.strokes, putts: MISSING.putts ?? 0 });
        console.log(`\nAdding hole ${h.holeNumber} (par ${h.par}): ${h.strokes} strokes, ${h.putts} putts.`);
    }
    for (const [n, v] of Object.entries(SET)) {
        const h = score.find((x) => x.holeNumber === Number(n));
        if (!h) throw new Error(`Hole ${n} isn't on the scorecard`);
        Object.assign(h, v);
    }
    if (SWAP) {
        const [a, b] = SWAP.map((n) => score.find((h) => h.holeNumber === n));
        if (!a || !b) throw new Error(`Can't swap: hole ${SWAP.join(' or ')} isn't on the scorecard`);
        for (const key of ['strokes', 'putts', 'shots']) [a[key], b[key]] = [b[key], a[key]];
    }
    for (const h of score) h.shots.forEach((s, i) => { s.shotNumber = i + 1; });

    const unscored = score.filter((h) => h.strokes == null && h.shots.length);
    const before = videos(pieces.flatMap((r) => r.score));
    console.log(`\nCombined round${SWAP ? ` (holes ${SWAP.join(' and ')} swapped)` : ''}:\n${card(score)}`);
    const played = score.filter((h) => h.strokes != null);
    console.log(`  Total: ${played.reduce((n, h) => n + h.strokes, 0)} strokes over ${played.length} holes, ` +
        `${videos(score)} of ${before} video(s) kept`);
    if (unscored.length) {
        console.log(`\n! Hole(s) ${unscored.map((h) => h.holeNumber).join(', ')} have shots but no score, so they won't count. ` +
            `Add e.g. --set ${unscored[0].holeNumber}=${unscored[0].shots.length + 2}/2 (strokes/putts).`);
    }
    if (videos(score) !== before) throw new Error('Some videos would be lost; nothing was changed.');
    if (!played.length) throw new Error('No hole has a score; nothing was changed.');

    if (!APPLY) {
        console.log('\nNothing changed. Run again with --apply to save this.');
        return;
    }

    // Undo file first
    const backups = path.join(__dirname, 'backups');
    fs.mkdirSync(backups, { recursive: true });
    const backup = path.join(backups, `rounds-${LOGIN}-${pickDay}-${Date.now()}.json`);
    fs.writeFileSync(backup, JSON.stringify(pieces.map((r) => r.toObject()), null, 2));
    console.log(`\nBacked up the ${pieces.length} round(s) to ${backup}`);

    const lastShot = score.flatMap((h) => h.shots).reduce((t, s) => (s.loggedAt > t ? s.loggedAt : t), base.startedAt);
    const finishedAt = pieces.reduce((t, r) => (r.finishedAt && r.finishedAt > t ? r.finishedAt : t), lastShot);

    base.score = score;
    base.status = 'completed';
    base.finishedAt = finishedAt;
    base.holesPlayed = played.length;
    base.totalStrokes = played.reduce((n, h) => n + h.strokes, 0);
    base.totalPutts = played.reduce((n, h) => n + (h.putts ?? 0), 0);
    base.totalPar = score.reduce((n, h) => n + (h.par ?? 0), 0);
    await base.save();

    // Check it, then remove the emptied pieces (their videos now belong to the joined round)
    const saved = await Round.findById(base._id);
    if (saved.status !== 'completed' || videos(saved.score) !== before) {
        throw new Error(`Round ${base._id} didn't save as expected; the other pieces were left alone.`);
    }
    const others = pieces.slice(1).map((r) => r._id);
    if (others.length) await Round.deleteMany({ _id: { $in: others }, userId: user._id });
    console.log(`Saved round ${base._id}: ${saved.totalStrokes} strokes over ${saved.holesPlayed} holes, ` +
        `${videos(saved.score)} video(s). Removed ${others.length} leftover piece(s).`);
    console.log('Pull to refresh the Rounds tab in the app.');
}

main()
    .catch((e) => {
        console.error(`\n${e.message}`);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
