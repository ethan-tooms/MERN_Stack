const mongoose = require('mongoose');
const { Round, Course } = require('../models');

// ---------------------------- Helpers ---------------------------------------

const isInt = Number.isInteger;

const roundNotFound = (res) => res.status(404).json({error: 'Round not found.'});

async function findOwnedRound(req){

    const {id} = req.params;

    if(!mongoose.isObjectIdOrHexString(id)){

        return null;

    }

    return Round.findOne({_id: id, userId: req.user.id});

}

function parseHoleNumber(value) {

    return /^\d+$/.test(value) && Number(value) >= 1 ? Number(value) : null;

}

function recalcTotals(round){

    const played = round.score.filter((h) => h.strokes != null);

    round.holesPlayed = played.length;
    round.totalStrokes = played.reduce((sum, h) => sum + h.strokes, 0);
    round.totalPutts = played.reduce((sum, h) => sum + (h.putts ?? 0), 0);
    round.totalPar = round.score.reduce((sum, h) => sum + (h.par ?? 0), 0); 

}

function strokesPuttsError(strokes, putts) {

    if (!isInt(strokes) || strokes < 1 || strokes > 15) {

        return 'Strokes must be a whole number from 1 to 15.';

    }
    if (!isInt(putts) || putts < 0 || putts > strokes){

        return 'Putts must be a whole number from 0 to the number of strokes.';

    }
    return null;

}

const NO_HOLE_SCORED = 'Score at least one hole before ending the round.';

// ---------------------------- Handlers --------------------------------------

exports.listRounds = async (req, res) => {

    const filter = { userId: req.user.id };
 
    if (req.query.status !== undefined) {

        if (!Round.schema.path('status').enumValues.includes(req.query.status)) {

            return res.status(400).json({ error: 'That status filter is not valid.' });

        }
        
        filter.status = req.query.status;

    }
 
    const rounds = await Round.find(filter).sort({ startedAt: -1 });

    return res.status(200).json(rounds);

};