import { describe, test, beforeAll, afterAll, beforeEach, afterEach, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { User, Course, Round } from '../models';
import { CLUBS, isValidEmail, normalizePhone, isValidBag } from '../utils/validate';
import { toCourse } from '../utils/osm';

// Swing videos go to a throwaway folder, set before the app (and its static route) loads
const videoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pinpoint-videos-'));
process.env.VIDEO_DIR = videoDir;

let mongoServer;
let app;
let mailer;

beforeAll(async () => {
  // A throwaway MongoDB that lives in memory for the length of the test run
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14' }
  });
  process.env.JWT_SECRET = 'test-secret';
  await mongoose.connect(mongoServer.getUri());

  // $near needs the 2dsphere index to exist before the first query
  await Course.init();

  // Load the app AFTER the environment is set up.
  // server.js only connects and listens when run directly, so this just loads the routes.
  app = require('../server');
  // The same mailer object the controllers use, so it can be replaced with a fake
  mailer = require('../utils/mailer');
}, 120000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

afterEach(async () => {
  // Every test starts from an empty database
  await User.deleteMany({});
  await Course.deleteMany({});
});

// Fake OpenStreetMap: tests never call the real Photon service.
// By default Photon finds nothing; a test can give it its own answer.
let fetchSpy;
beforeEach(() => {
  fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(photonAnswer([]));
});
afterEach(() => {
  fetchSpy.mockRestore();
});

// Fake email: tests never send real email. Every email the API would send is
// kept in sentEmails, so a test can read the code from it.
let sentEmails;
let mailSpy;
beforeEach(() => {
  sentEmails = [];
  mailSpy = vi.spyOn(mailer, 'sendCodeEmail').mockImplementation(async (to, code, purpose) => {
    sentEmails.push({ to, code, purpose });
  });
});
afterEach(() => {
  mailSpy.mockRestore();
});

// --- Helpers --------------------------------------------------------------

const newUser = {
  firstName: 'Test',
  lastName: 'User',
  login: 'tester',
  password: 'secret123',
  email: 'tester@example.com'
};

const register = (overrides = {}) =>
  request(app).post('/api/auth/register').send({ ...newUser, ...overrides });

const login = (body) => request(app).post('/api/auth/login').send(body);

const auth = (token) => ({ Authorization: `Bearer ${token}` });

// The code from the last email sent for this purpose ('verify' or 'reset')
const lastCode = (purpose) => sentEmails.filter((e) => e.purpose === purpose).pop().code;

// Registers a user and verifies their email with the emailed code, like a real user
const registerVerified = async (overrides = {}) => {
  await register(overrides);
  const userLogin = overrides.login ?? newUser.login;
  return request(app).post('/api/auth/verify-email').send({ login: userLogin, code: lastCode('verify') });
};

// Registers a verified user and returns their token
const registerAndGetToken = async (overrides = {}) => (await registerVerified(overrides)).body.token;

// Three courses: two near UCF, one in Winter Park
const sampleCourses = [
  {
    courseName: 'Twin Rivers Golf Club',
    address: '2100 Ekana Dr, Oviedo, FL 32765',
    location: { type: 'Point', coordinates: [-81.1762319143204, 28.655854640988856] },
    numberOfHoles: 18,
    par: 72,
    holes: [{ number: 1, par: 4, yards: 405 }]
  },
  {
    courseName: 'Winter Park Golf Course',
    address: '761 Old England Ave, Winter Park, FL 32789',
    location: { type: 'Point', coordinates: [-81.34846736732531, 28.603734180657018] },
    numberOfHoles: 9,
    par: 35,
    holes: [{ number: 1, par: 4, yards: 241 }]
  },
  {
    courseName: 'Stoneybrook East Golf Club',
    address: '2900 Northampton Ave, Orlando, FL 32828',
    location: { type: 'Point', coordinates: [-81.17987, 28.512068] },
    numberOfHoles: 18,
    par: 72,
    holes: [{ number: 1, par: 4, yards: 380 }]
  }
];

const seedCourses = () => Course.insertMany(sampleCourses);

// UCF main campus
const UCF = { lat: 28.6024, lng: -81.2001 };

// What Photon sends back: a GeoJSON FeatureCollection
const photonAnswer = (features) => ({
  ok: true,
  json: async () => ({ type: 'FeatureCollection', features })
});

// One golf course as Photon describes it
const photonCourse = (name, id, lng, lat, extra = {}) => ({
  type: 'Feature',
  geometry: { type: 'Point', coordinates: [lng, lat] },
  properties: {
    name, osm_type: 'W', osm_id: id,
    housenumber: '100', street: 'Golf Rd', city: 'Orlando', state: 'Florida', postcode: '32816',
    ...extra
  }
});

// --- Health and general ---------------------------------------------------

describe('Health and general', () => {
  test('GET /api/health returns 200 and status ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('an unknown route returns 404', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
  });

  test('a body that is not valid JSON returns 400 with a JSON error', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('GET /api/docs serves the documentation page', async () => {
    const res = await request(app).get('/api/docs');
    expect(res.status).toBe(200);
    expect(res.text).toContain('swagger-ui');
  });
});

// --- Register -------------------------------------------------------------

describe('POST /api/auth/register', () => {
  test('creates a user and returns 201, a message and the user, not verified yet', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('Account created. Check your email for a 6-digit code.');
    expect(res.body.user.login).toBe('tester');
    expect(res.body.user.emailVerified).toBe(false);
  });

  test('never returns the password', async () => {
    const res = await register();
    expect(res.body.user.password).toBeUndefined();
  });

  test('does not log the user in: no token until the email is verified', async () => {
    const res = await register();
    expect(res.body.token).toBeUndefined();
  });

  test('emails a 6-digit verification code to the new user', async () => {
    await register();
    expect(sentEmails.length).toBe(1);
    expect(sentEmails[0].to).toBe('tester@example.com');
    expect(sentEmails[0].purpose).toBe('verify');
    expect(sentEmails[0].code).toMatch(/^\d{6}$/);
  });

  test('stores only a hash of the code, never the code itself', async () => {
    await register();
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.verifyCode.hash).not.toBe(lastCode('verify'));
    expect(stored.verifyCode.hash).toMatch(/^\$2[aby]\$/);
  });

  test('returns 400 when the email is missing (the code is sent there)', async () => {
    const res = await register({ email: undefined });
    expect(res.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test('still creates the account if the email cannot be sent', async () => {
    mailSpy.mockRejectedValue(new Error('smtp down'));
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.message).toMatch(/couldn't send/);
    expect(await User.countDocuments({ login: 'tester' })).toBe(1);
  });

  test('stores a bcrypt hash, never the plain-text password', async () => {
    await register();
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.password).not.toBe('secret123');
    expect(stored.password).toMatch(/^\$2[aby]\$/); // bcrypt hash prefix
  });

  test('ignores a role sent by the client', async () => {
    await register({ role: 'admin' });
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.role).toBe('user');
  });

  test('returns 400 when the password is missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ login: 'nopass' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('returns 400 when the login is missing', async () => {
    const res = await request(app).post('/api/auth/register').send({ password: 'secret123' });
    expect(res.status).toBe(400);
  });

  test('returns 409 when the login is already taken', async () => {
    await register();
    const res = await register();
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('Login already exists');
  });
    test('returns the user in the shared shape, with the default bag', async () => {
    const res = await register();
    expect(Object.keys(res.body.user).sort()).toEqual(
      ['bag', 'email', 'emailVerified', 'firstName', 'id', 'lastName', 'login', 'phone'].sort()
    );
    expect(res.body.user.bag.length).toBe(13);
  });

  test('returns 400 for an email without @', async () => {
    const res = await register({ email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('saves a phone sent at registration as (xxx) xxx-xxxx', async () => {
    const res = await register({ phone: '407.555.0100' });
    expect(res.status).toBe(201);
    expect(res.body.user.phone).toBe('(407) 555-0100');
  });

  test('returns 400 for a phone that is not 10 digits', async () => {
    const res = await register({ phone: '12345' });
    expect(res.status).toBe(400);
  });

  test('works without a phone', async () => {
    const res = await register();
    expect(res.status).toBe(201);
    expect(res.body.user.phone).toBe('');
  });
});

// --- Login ----------------------------------------------------------------

describe('POST /api/auth/login', () => {
  test('logs in with the right password: 200, token and user with email', async () => {
    await registerVerified();
    const res = await login({ login: 'tester', password: 'secret123' });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('User logged in');
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.login).toBe('tester');
    expect(res.body.user.email).toBe('tester@example.com');
    expect(res.body.user.password).toBeUndefined();
  });

  test('returns 403 for the right password when the email is not verified', async () => {
    await register();
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Please verify your email before logging in.');
    expect(res.body.token).toBeUndefined();
  });

  test('a user saved before email verification existed (no emailVerified field) can log in', async () => {
    await register();
    await User.collection.updateOne({ login: 'tester' }, { $unset: { emailVerified: '' } });
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.status).toBe(200);
  });

  test('returns 401 for a wrong password', async () => {
    await register();
    const res = await login({ login: 'tester', password: 'wrong-password' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid login or password');
  });

  test('returns the same 401 for an unknown user', async () => {
    const res = await login({ login: 'nobody', password: 'secret123' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Invalid login or password');
  });

  test('returns 400 when a field is missing', async () => {
    const res = await login({ login: 'tester' });
    expect(res.status).toBe(400);
  });

  test('is not fooled by a MongoDB operator in the body (NoSQL injection)', async () => {
    await register();
    const res = await login({ login: { $ne: null }, password: 'secret123' });
    expect(res.status).toBe(401);
  });
  
  test('returns the same user shape as register, with bag and phone', async () => {
    await registerVerified({ phone: '4075550100' });
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.body.user.id).toBeDefined();
    expect(res.body.user.phone).toBe('(407) 555-0100');
    expect(res.body.user.bag.length).toBe(13);
    expect(res.body.user.role).toBeUndefined();
  });
  test('returns the same user shape as register, with bag and phone', async () => {
    await registerVerified({ phone: '4075550100' });
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.body.user.id).toBeDefined();
    expect(res.body.user.phone).toBe('(407) 555-0100');
    expect(res.body.user.bag.length).toBe(13);
    expect(res.body.user.role).toBeUndefined();
  });
});

// --- Email verification ---------------------------------------------------

const verify = (body) => request(app).post('/api/auth/verify-email').send(body);
const resend = (body) => request(app).post('/api/auth/resend-code').send(body);

describe('POST /api/auth/verify-email', () => {
  test('the emailed code verifies the account and logs the user in', async () => {
    await register();
    const res = await verify({ login: 'tester', code: lastCode('verify') });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Email verified.');
    expect(res.body.user.emailVerified).toBe(true);
    const payload = jwt.verify(res.body.token, 'test-secret');
    expect(payload.sub).toBe(res.body.user.id);
  });

  test('after verifying, login works', async () => {
    await registerVerified();
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.status).toBe(200);
  });

  test('removes the code once it is used, so it works only once', async () => {
    await register();
    const code = lastCode('verify');
    await verify({ login: 'tester', code });
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.verifyCode).toBeUndefined();

    const again = await verify({ login: 'tester', code });
    expect(again.status).toBe(400);
  });

  test('returns 400 for a wrong code, and the account stays unverified', async () => {
    await register();
    const wrong = lastCode('verify') === '000000' ? '111111' : '000000';
    const res = await verify({ login: 'tester', code: wrong });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/wrong or has expired/);
    expect((await User.findOne({ login: 'tester' })).emailVerified).toBe(false);
  });

  test('returns 400 for an expired code', async () => {
    await register();
    await User.updateOne({ login: 'tester' }, { 'verifyCode.expiresAt': new Date(Date.now() - 1000) });
    const res = await verify({ login: 'tester', code: lastCode('verify') });
    expect(res.status).toBe(400);
  });

  test('locks the code after 5 wrong tries, even the right code stops working', async () => {
    await register();
    const right = lastCode('verify');
    const wrong = right === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) {
      await verify({ login: 'tester', code: wrong });
    }
    const res = await verify({ login: 'tester', code: right });
    expect(res.status).toBe(400);
  });

  test('gives an unknown login the same 400 as a bad code', async () => {
    const res = await verify({ login: 'nobody', code: '123456' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/wrong or has expired/);
  });

  test('returns 400 for an account that is already verified', async () => {
    await registerVerified();
    const res = await verify({ login: 'tester', code: '123456' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already verified/);
  });

  test('returns 400 when a field is missing or not text', async () => {
    for (const body of [{ login: 'tester' }, { code: '123456' }, { login: { $ne: null }, code: '123456' }]) {
      const res = await verify(body);
      expect(res.status).toBe(400);
    }
  });
});

describe('POST /api/auth/resend-code', () => {
  test('sends a new code, and the new code works', async () => {
    await register();
    const res = await resend({ login: 'tester' });
    expect(res.status).toBe(200);
    expect(sentEmails.length).toBe(2);

    const ok = await verify({ login: 'tester', code: lastCode('verify') });
    expect(ok.status).toBe(200);
  });

  test('the new code replaces the old one', async () => {
    await register();
    const first = lastCode('verify');
    await resend({ login: 'tester' });
    if (lastCode('verify') !== first) {
      const res = await verify({ login: 'tester', code: first });
      expect(res.status).toBe(400);
    }
  });

  test('gives the same answer for an unknown login, and sends nothing', async () => {
    const res = await resend({ login: 'nobody' });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('If this account needs verifying, a new code has been sent.');
    expect(sentEmails.length).toBe(0);
  });

  test('sends nothing to an account that is already verified', async () => {
    await registerVerified();
    sentEmails.length = 0;
    await resend({ login: 'tester' });
    expect(sentEmails.length).toBe(0);
  });

  test('returns 502 if the email cannot be sent', async () => {
    await register();
    mailSpy.mockRejectedValue(new Error('smtp down'));
    const res = await resend({ login: 'tester' });
    expect(res.status).toBe(502);
  });

  test('returns 400 when the login is missing', async () => {
    const res = await resend({});
    expect(res.status).toBe(400);
  });
});

// --- Password reset -------------------------------------------------------

const forgot = (body) => request(app).post('/api/auth/forgot-password').send(body);
const reset = (body) => request(app).post('/api/auth/reset-password').send(body);

describe('POST /api/auth/forgot-password', () => {
  test('emails a 6-digit reset code to the account email', async () => {
    await registerVerified();
    const res = await forgot({ login: 'tester' });
    expect(res.status).toBe(200);
    const email = sentEmails.pop();
    expect(email.to).toBe('tester@example.com');
    expect(email.purpose).toBe('reset');
    expect(email.code).toMatch(/^\d{6}$/);
  });

  test('gives the same answer for an unknown login, and sends nothing', async () => {
    const res = await forgot({ login: 'nobody' });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('If this account exists, a reset code has been sent to its email.');
    expect(sentEmails.length).toBe(0);
  });

  test('returns 502 if the email cannot be sent', async () => {
    await registerVerified();
    mailSpy.mockRejectedValue(new Error('smtp down'));
    const res = await forgot({ login: 'tester' });
    expect(res.status).toBe(502);
  });

  test('returns 400 when the login is missing', async () => {
    const res = await forgot({});
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/reset-password', () => {
  test('the emailed code sets a new password: the new one works, the old one does not', async () => {
    await registerVerified();
    await forgot({ login: 'tester' });
    const res = await reset({ login: 'tester', code: lastCode('reset'), password: 'newpass456' });
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('Password updated. You can log in now.');

    expect((await login({ login: 'tester', password: 'newpass456' })).status).toBe(200);
    expect((await login({ login: 'tester', password: 'secret123' })).status).toBe(401);
  });

  test('stores the new password as a bcrypt hash', async () => {
    await registerVerified();
    await forgot({ login: 'tester' });
    await reset({ login: 'tester', code: lastCode('reset'), password: 'newpass456' });
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.password).not.toBe('newpass456');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  test('the code works only once', async () => {
    await registerVerified();
    await forgot({ login: 'tester' });
    const code = lastCode('reset');
    await reset({ login: 'tester', code, password: 'newpass456' });
    const again = await reset({ login: 'tester', code, password: 'other789' });
    expect(again.status).toBe(400);
  });

  test('also verifies the email of an unverified account (the code came by email)', async () => {
    await register();
    await forgot({ login: 'tester' });
    await reset({ login: 'tester', code: lastCode('reset'), password: 'newpass456' });
    expect((await login({ login: 'tester', password: 'newpass456' })).status).toBe(200);
  });

  test('returns 400 for a wrong code, and the password does not change', async () => {
    await registerVerified();
    await forgot({ login: 'tester' });
    const wrong = lastCode('reset') === '000000' ? '111111' : '000000';
    const res = await reset({ login: 'tester', code: wrong, password: 'newpass456' });
    expect(res.status).toBe(400);
    expect((await login({ login: 'tester', password: 'secret123' })).status).toBe(200);
  });

  test('returns 400 when no reset was asked for', async () => {
    await registerVerified();
    const res = await reset({ login: 'tester', code: '123456', password: 'newpass456' });
    expect(res.status).toBe(400);
  });

  test('returns 400 for an expired code', async () => {
    await registerVerified();
    await forgot({ login: 'tester' });
    await User.updateOne({ login: 'tester' }, { 'resetCode.expiresAt': new Date(Date.now() - 1000) });
    const res = await reset({ login: 'tester', code: lastCode('reset'), password: 'newpass456' });
    expect(res.status).toBe(400);
  });

  test('returns 400 when a field is missing or not text', async () => {
    for (const body of [
      { login: 'tester', code: '123456' },
      { login: 'tester', password: 'x' },
      { login: 'tester', code: '123456', password: { $ne: null } }
    ]) {
      const res = await reset(body);
      expect(res.status).toBe(400);
    }
  });
});

// --- Auth middleware (tested through PATCH /api/users/me) -----------------

describe('requireAuth', () => {
  test('returns 401 without a token', async () => {
    const res = await request(app).patch('/api/users/me').send({ firstName: 'X' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBeDefined();
  });

  test('returns 401 with a token that is not a real token', async () => {
    const res = await request(app)
      .patch('/api/users/me')
      .set(auth('not-a-real-token'))
      .send({ firstName: 'X' });
    expect(res.status).toBe(401);
  });

  test('returns 401 with a token signed by a different secret', async () => {
    const fake = jwt.sign({ sub: new mongoose.Types.ObjectId().toString() }, 'wrong-secret');
    const res = await request(app).patch('/api/users/me').set(auth(fake)).send({ firstName: 'X' });
    expect(res.status).toBe(401);
  });

  test('returns 401 with an expired token', async () => {
    const expired = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString() },
      'test-secret',
      { expiresIn: -10 }
    );
    const res = await request(app).patch('/api/users/me').set(auth(expired)).send({ firstName: 'X' });
    expect(res.status).toBe(401);
  });

  test('returns 401 when the header is missing the "Bearer" word', async () => {
    const token = await registerAndGetToken();
    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', token)
      .send({ firstName: 'X' });
    expect(res.status).toBe(401);
  });
});

// --- Courses (public) -----------------------------------------------------

describe('GET /api/courses', () => {
  test('is public: works without a token', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses');
    expect(res.status).toBe(200);
  });

  test('returns every course, sorted A to Z', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses');
    expect(res.body.map((c) => c.courseName)).toEqual([
      'Stoneybrook East Golf Club',
      'Twin Rivers Golf Club',
      'Winter Park Golf Course'
    ]);
  });

  test('returns an empty array when there are no courses', async () => {
    const res = await request(app).get('/api/courses');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('includes the holes', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses');
    expect(res.body[0].holes.length).toBe(1);
  });
});

describe('GET /api/courses/nearby', () => {
  test('is public: works without a token', async () => {
    await seedCourses();
    const res = await request(app).get(`/api/courses/nearby?lat=${UCF.lat}&lng=${UCF.lng}`);
    expect(res.status).toBe(200);
  });

  test('returns courses closest first', async () => {
    await seedCourses();
    const res = await request(app).get(
      `/api/courses/nearby?lat=${UCF.lat}&lng=${UCF.lng}&maxDistance=80000`
    );
    // Twin Rivers (~6 km), Stoneybrook (~10 km), Winter Park (~15 km)
    expect(res.body.map((c) => c.courseName)).toEqual([
      'Twin Rivers Golf Club',
      'Stoneybrook East Golf Club',
      'Winter Park Golf Course'
    ]);
  });

  test('each course has distanceMeters, a whole number, growing with distance', async () => {
    await seedCourses();
    const res = await request(app).get(`/api/courses/nearby?lat=${UCF.lat}&lng=${UCF.lng}`);
    const d = res.body.map((c) => c.distanceMeters);
    d.forEach((m) => expect(Number.isInteger(m)).toBe(true));
    expect(d).toEqual([...d].sort((a, b) => a - b));
    expect(d[0]).toBeGreaterThan(5000);
    expect(d[0]).toBeLessThan(8000);
  });

  test('returns at most 10 courses', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      courseName: `Course ${i}`,
      address: `${i} Test St, Orlando, FL 32816`,
      location: { type: 'Point', coordinates: [UCF.lng + i * 0.001, UCF.lat] }
    }));
    await Course.insertMany(many);
    const res = await request(app).get(`/api/courses/nearby?lat=${UCF.lat}&lng=${UCF.lng}`);
    expect(res.body.length).toBe(10);
    expect(res.body[0].courseName).toBe('Course 0');
  });

  test('maxDistance leaves out courses that are too far', async () => {
    await seedCourses();
    const res = await request(app).get(
      `/api/courses/nearby?lat=${UCF.lat}&lng=${UCF.lng}&maxDistance=8000`
    );
    expect(res.body.map((c) => c.courseName)).toEqual(['Twin Rivers Golf Club']);
  });

  test('works without maxDistance (uses the default)', async () => {
    await seedCourses();
    const res = await request(app).get(`/api/courses/nearby?lat=${UCF.lat}&lng=${UCF.lng}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(3);
  });

  test('returns [] when no course is in range', async () => {
    await seedCourses();
    // Paris: far from every Orlando course
    const res = await request(app).get('/api/courses/nearby?lat=48.8566&lng=2.3522');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns 400 when lat or lng is missing', async () => {
    const res = await request(app).get(`/api/courses/nearby?lng=${UCF.lng}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });

  test('returns 400 when lat or lng is empty', async () => {
    const res = await request(app).get('/api/courses/nearby?lat=&lng=');
    expect(res.status).toBe(400);
  });

  test('returns 400 when lat or lng is not a number', async () => {
    const res = await request(app).get('/api/courses/nearby?lat=abc&lng=-81.2');
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe('GET /api/courses/search', () => {
  test('is public: works without a token', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=twin');
    expect(res.status).toBe(200);
  });

  test('matches part of a course name, ignoring case', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=TWIN');
    expect(res.body.map((c) => c.courseName)).toEqual(['Twin Rivers Golf Club']);
  });

  test('matches only the name, not the address', async () => {
    await seedCourses();
    // "Oviedo" is only in Twin Rivers' address
    const res = await request(app).get('/api/courses/search?q=oviedo');
    expect(res.body).toEqual([]);
  });

  test('without a location: A to Z, with no distance', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=golf');
    expect(res.body.map((c) => c.courseName)).toEqual([
      'Stoneybrook East Golf Club',
      'Twin Rivers Golf Club',
      'Winter Park Golf Course'
    ]);
    expect(res.body[0].distanceMeters).toBeUndefined();
  });

  test('with a location: closest first, with distanceMeters', async () => {
    await seedCourses();
    const res = await request(app).get(
      `/api/courses/search?q=golf&lat=${UCF.lat}&lng=${UCF.lng}`
    );
    expect(res.body.map((c) => c.courseName)).toEqual([
      'Twin Rivers Golf Club',
      'Stoneybrook East Golf Club',
      'Winter Park Golf Course'
    ]);
    expect(Number.isInteger(res.body[0].distanceMeters)).toBe(true);
  });

  test('with a location: leaves out courses over ~100 km away', async () => {
    await seedCourses();
    // Tampa: about 130 km from the Orlando courses
    const res = await request(app).get('/api/courses/search?q=golf&lat=27.9506&lng=-82.4572');
    expect(res.body).toEqual([]);
  });

  test('a bad location falls back to A to Z instead of an error', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=golf&lat=abc&lng=-81.2');
    expect(res.status).toBe(200);
    expect(res.body[0].courseName).toBe('Stoneybrook East Golf Club');
  });

  test('returns at most 10 courses', async () => {
    const many = Array.from({ length: 12 }, (_, i) => ({
      courseName: `Golf ${String(i).padStart(2, '0')}`,
      address: `${i} Test St, Orlando, FL 32816`,
      location: { type: 'Point', coordinates: [UCF.lng + i * 0.001, UCF.lat] }
    }));
    await Course.insertMany(many);
    const res = await request(app).get('/api/courses/search?q=golf');
    expect(res.body.length).toBe(10);
  });

  test('returns [] when nothing matches', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=zzz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('returns 400 when q is missing or shorter than 2 characters', async () => {
    for (const url of ['/api/courses/search', '/api/courses/search?q=', '/api/courses/search?q=a']) {
      const res = await request(app).get(url);
      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
    }
  });

  test('regex characters do not crash', async () => {
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=' + encodeURIComponent('(*'));
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  test('is not caught by /:id', async () => {
    // if /search were below /:id, "search" would be read as an id → 400 "Course not found."
    await seedCourses();
    const res = await request(app).get('/api/courses/search?q=tw');
    expect(res.status).toBe(200);
  });
});

describe('GET /api/courses/:id', () => {
  test('is public and returns one course with its holes', async () => {
    const [course] = await seedCourses();
    const res = await request(app).get(`/api/courses/${course._id}`);
    expect(res.status).toBe(200);
    expect(res.body.courseName).toBe('Twin Rivers Golf Club');
    expect(res.body.holes.length).toBe(1);
  });

  test('returns 404 for an id that does not exist', async () => {
    const res = await request(app).get(`/api/courses/${new mongoose.Types.ObjectId()}`);
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Course not found.');
  });

  test('returns 400 for an id that is not a valid ObjectId', async () => {
    const res = await request(app).get('/api/courses/abc');
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Course not found.');
  });
});

// --- Profile --------------------------------------------------------------

describe('PATCH /api/users/me', () => {
  test('updates the allowed fields and returns the updated user', async () => {
    const token = await registerAndGetToken();
    const res = await request(app)
      .patch('/api/users/me')
      .set(auth(token))
      .send({ firstName: 'Lydia', email: 'new@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.user.firstName).toBe('Lydia');
    expect(res.body.user.email).toBe('new@example.com');
    expect(res.body.user.login).toBe('tester');
  });

  test('saves the change in the database', async () => {
    const token = await registerAndGetToken();
    await request(app).patch('/api/users/me').set(auth(token)).send({ lastName: 'Changed' });
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.lastName).toBe('Changed');
  });

  test('leaves fields that were not sent unchanged', async () => {
    const token = await registerAndGetToken();
    await request(app).patch('/api/users/me').set(auth(token)).send({ firstName: 'Only' });
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.lastName).toBe('User');
    expect(stored.email).toBe('tester@example.com');
  });

  test('never changes role, login or password', async () => {
    const token = await registerAndGetToken();
    const before = await User.findOne({ login: 'tester' });

    await request(app)
      .patch('/api/users/me')
      .set(auth(token))
      .send({ role: 'admin', login: 'hacker', password: 'newpass' });

    const after = await User.findById(before._id);
    expect(after.role).toBe('user');
    expect(after.login).toBe('tester');
    expect(after.password).toBe(before.password);
  });

  test('never returns the password', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).patch('/api/users/me').set(auth(token)).send({ firstName: 'X' });
    expect(res.body.user.password).toBeUndefined();
  });

  test('only changes the logged-in user', async () => {
    const token = await registerAndGetToken();
    await register({ login: 'other', email: 'other@example.com' });

    await request(app).patch('/api/users/me').set(auth(token)).send({ firstName: 'Changed' });

    const other = await User.findOne({ login: 'other' });
    expect(other.firstName).toBe('Test');
  });

  test('returns 404 when the account no longer exists', async () => {
    const token = await registerAndGetToken();
    await User.deleteMany({});
    const res = await request(app).patch('/api/users/me').set(auth(token)).send({ firstName: 'X' });
    expect(res.status).toBe(404);
  });

  test('returns 400 (not 500) for a field with the wrong type', async () => {
    const token = await registerAndGetToken();
    const res = await request(app)
      .patch('/api/users/me')
      .set(auth(token))
      .send({ firstName: { nested: 'object' } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

describe('GET /api/auth/me', () => {
  test('returns the logged-in user', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.user.login).toBe('tester');
    expect(res.body.user.email).toBe('tester@example.com');
    expect(res.body.user.password).toBeUndefined();
  });

  test('returns 401 without a token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('returns 404 when the account no longer exists', async () => {
    const token = await registerAndGetToken();
    await User.deleteMany({});
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(404);
  });
    test('accepts a valid bag and returns it', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).patch('/api/users/me').set(auth(token))
      .send({ bag: ['Driver', '7i', 'PW'] });
    expect(res.status).toBe(200);
    expect(res.body.user.bag).toEqual(['Driver', '7i', 'PW']);
  });

  test('saves the bag in the database', async () => {
    const token = await registerAndGetToken();
    await request(app).patch('/api/users/me').set(auth(token)).send({ bag: ['Driver', 'SW'] });
    const stored = await User.findOne({ login: 'tester' });
    expect([...stored.bag]).toEqual(['Driver', 'SW']);
  });

  test('rejects an unknown club, duplicates, an empty bag, more than 14, or a non-array', async () => {
    const token = await registerAndGetToken();
    for (const bag of [['Banana'], ['7i', '7i'], [], CLUBS, 'Driver']) {
      const res = await request(app).patch('/api/users/me').set(auth(token)).send({ bag });
      expect(res.status).toBe(400);
    }
  });

  test('rejects an email without @', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).patch('/api/users/me').set(auth(token)).send({ email: 'nope' });
    expect(res.status).toBe(400);
  });

  test('saves any phone format as (xxx) xxx-xxxx', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).patch('/api/users/me').set(auth(token)).send({ phone: '407-555-0100' });
    expect(res.status).toBe(200);
    expect(res.body.user.phone).toBe('(407) 555-0100');
  });

  test('rejects a phone that is not 10 digits', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).patch('/api/users/me').set(auth(token)).send({ phone: '12345' });
    expect(res.status).toBe(400);
  });

  test('an empty phone clears it', async () => {
    const token = await registerAndGetToken();
    await request(app).patch('/api/users/me').set(auth(token)).send({ phone: '4075550100' });
    const res = await request(app).patch('/api/users/me').set(auth(token)).send({ phone: '' });
    expect(res.status).toBe(200);
    expect(res.body.user.phone).toBe('');
  });

  test('a rejected request changes nothing', async () => {
    const token = await registerAndGetToken();
    await request(app).patch('/api/users/me').set(auth(token))
      .send({ firstName: 'Changed', email: 'nope' });
    const stored = await User.findOne({ login: 'tester' });
    expect(stored.firstName).toBe('Test');
  });
});

// --- Rounds ---------------------------------------------------------------
 
// A 3-hole course (par 4 + 3 + 5 = 12) so totals are easy to check by hand
const roundCourse = {
  courseName: 'Test Links',
  address: '1 Fairway Dr, Orlando, FL 32801',
  location: { type: 'Point', coordinates: [-81.38, 28.54] },
  numberOfHoles: 3,
  par: 12,
  holes: [
    { number: 1, par: 4, yards: 380 },
    { number: 2, par: 3, yards: 160 },
    { number: 3, par: 5, yards: 520 }
  ]
};
 
// Registers the default user, creates the course and starts a round on it
const startRound = async () => {
  const token = await registerAndGetToken();
  const course = await Course.create(roundCourse);
  const res = await request(app).post('/api/rounds').set(auth(token)).send({ courseId: String(course._id) });
  return { token, course, round: res.body, res };
};
 
const holeUrl = (round, n) => `/api/rounds/${round._id}/holes/${n}`;
 
describe('POST /api/rounds (start a round)', () => {
  test('creates an in-progress round with one empty entry per course hole', async () => {
    const { round, res, course } = await startRound();
 
    expect(res.status).toBe(201);
    expect(round.status).toBe('in-progress');
    expect(round.courseId).toBe(String(course._id));
    expect(round.courseName).toBe('Test Links');
    expect(round.totalPar).toBe(12);
    expect(round.totalStrokes).toBe(0);
    expect(round.holesPlayed).toBe(0);
    expect(round.finishedAt).toBeNull();
    expect(round.startedAt).toBeDefined();
    expect(round.score).toHaveLength(3);
    expect(round.score[1]).toEqual({ holeNumber: 2, par: 3, strokes: null, putts: null, shots: [] });
  });
 
  test('takes the user from the token, not the body', async () => {
    const token = await registerAndGetToken();
    const myId = jwt.verify(token, 'test-secret').sub;
    const course = await Course.create(roundCourse);
    const res = await request(app)
      .post('/api/rounds')
      .set(auth(token))
      .send({ courseId: String(course._id), userId: new mongoose.Types.ObjectId().toString() });
    expect(res.body.userId).toBe(myId);
  });
 
  test('returns 401 without a token', async () => {
    const res = await request(app).post('/api/rounds').send({});
    expect(res.status).toBe(401);
  });
 
  test('returns 400 for a missing or malformed courseId', async () => {
    const token = await registerAndGetToken();
    expect((await request(app).post('/api/rounds').set(auth(token)).send({})).status).toBe(400);
    expect((await request(app).post('/api/rounds').set(auth(token)).send({ courseId: 'nope' })).status).toBe(400);
  });
 
  test('returns 404 "Course not found." for an unknown course', async () => {
    const token = await registerAndGetToken();
    const res = await request(app)
      .post('/api/rounds')
      .set(auth(token))
      .send({ courseId: new mongoose.Types.ObjectId().toString() });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Course not found.');
  });
 
  test('accepts the web app body: a finished round saved as given, with totals', async () => {
    const token = await registerAndGetToken();
    const course = await Course.create(roundCourse);
    const res = await request(app)
      .post('/api/rounds')
      .set(auth(token))
      .send({
        courseId: String(course._id),
        courseName: 'Ignored name',
        date: '2026-11-01T15:00:00.000Z',
        status: 'completed',
        score: [
          { holeNumber: 1, par: 4, strokes: 5, putts: 2 },
          { holeNumber: 2, par: 3, strokes: 3, putts: 1 },
          { holeNumber: 3, par: 5, strokes: 6, putts: 2 }
        ]
      });
 
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('completed');
    expect(res.body.courseName).toBe('Test Links');
    expect(res.body.totalStrokes).toBe(14);
    expect(res.body.totalPutts).toBe(5);
    expect(res.body.totalPar).toBe(12);
    expect(res.body.holesPlayed).toBe(3);
    expect(res.body.startedAt).toBe('2026-11-01T15:00:00.000Z');
    expect(res.body.finishedAt).toBe('2026-11-01T15:00:00.000Z');
  });
 
  test('loads the holes of a searched course (not-loaded) from OpenStreetMap first', async () => {
    const token = await registerAndGetToken();
    const course = await Course.create({
      courseName: 'Searched Links',
      osm: { type: 'way', id: 777 },
      holesStatus: 'not-loaded',
      location: { type: 'Point', coordinates: [-81.38, 28.54] }
    });
    const line = [{ lat: 28.5700, lon: -81.3900 }, { lat: 28.5733, lon: -81.3900 }];
    fetchSpy.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        elements: [
          { type: 'way', tags: { golf: 'hole', ref: '2', par: '3' }, geometry: line },
          { type: 'way', tags: { golf: 'hole', ref: '1', par: '5' }, geometry: line }
        ]
      })
    });

    const res = await request(app).post('/api/rounds').set(auth(token)).send({ courseId: String(course._id) });

    expect(res.status).toBe(201);
    expect(res.body.score.map((h) => [h.holeNumber, h.par])).toEqual([[1, 5], [2, 3]]);
    expect(res.body.totalPar).toBe(8);
    const saved = await Course.findById(course._id);
    expect(saved.holesStatus).toBe('partial');
    expect(saved.holes).toHaveLength(2);
  });

  test('starts 18 estimated par-4 holes when the course has no holes', async () => {
    const token = await registerAndGetToken();
    const course = await Course.create({
      courseName: 'Holeless Links',
      osm: { type: 'node', id: 888 },
      holesStatus: 'not-loaded',
      location: { type: 'Point', coordinates: [-81.38, 28.54] }
    });
    // Overpass finds no holes (the default fake answer has none)

    const res = await request(app).post('/api/rounds').set(auth(token)).send({ courseId: String(course._id) });

    expect(res.status).toBe(201);
    expect(res.body.score).toHaveLength(18);
    expect(res.body.score.every((h) => h.par === 4 && h.parEstimated === true)).toBe(true);
    expect(res.body.totalPar).toBe(72);
    expect((await Course.findById(course._id)).holesStatus).toBe('none');
  });

  test('rejects a web app body with impossible strokes / putts', async () => {
    const token = await registerAndGetToken();
    const course = await Course.create(roundCourse);
    const res = await request(app)
      .post('/api/rounds')
      .set(auth(token))
      .send({ courseId: String(course._id), score: [{ holeNumber: 1, par: 4, strokes: 3, putts: 9 }] });
    expect(res.status).toBe(400);
  });
});
 
describe('PUT /api/rounds/:id/holes/:holeNumber (save a hole)', () => {
  test('saves strokes and putts and recalculates the totals', async () => {
    const { token, round } = await startRound();
 
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
    const res = await request(app).put(holeUrl(round, 3)).set(auth(token)).send({ strokes: 6, putts: 1 });
 
    expect(res.status).toBe(200);
    expect(res.body.totalStrokes).toBe(11);
    expect(res.body.totalPutts).toBe(3);
    expect(res.body.holesPlayed).toBe(2);
    expect(res.body.totalPar).toBe(12); // par of the whole course, not just played holes
    expect(res.body.score[0]).toMatchObject({ holeNumber: 1, strokes: 5, putts: 2 });
    expect(res.body.score[1]).toMatchObject({ holeNumber: 2, strokes: null, putts: null });
  });
 
  test('saving a hole again replaces its score instead of adding to it', async () => {
    const { token, round } = await startRound();
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
    const res = await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 4, putts: 1 });
    expect(res.body.totalStrokes).toBe(4);
    expect(res.body.holesPlayed).toBe(1);
  });
 
  test.each([
    ['strokes of 0', { strokes: 0, putts: 0 }],
    ['strokes above 15', { strokes: 16, putts: 2 }],
    ['non-integer strokes', { strokes: 4.5, putts: 1 }],
    ['strokes as a string', { strokes: '4', putts: 1 }],
    ['negative putts', { strokes: 4, putts: -1 }],
    ['more putts than strokes', { strokes: 3, putts: 4 }],
    ['missing putts', { strokes: 4 }]
  ])('returns 400 for %s', async (_name, body) => {
    const { token, round } = await startRound();
    const res = await request(app).put(holeUrl(round, 1)).set(auth(token)).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
 
  test('returns 400 for a hole that is not on the course', async () => {
    const { token, round } = await startRound();
    const res = await request(app).put(holeUrl(round, 4)).set(auth(token)).send({ strokes: 4, putts: 2 });
    expect(res.status).toBe(400);
  });
});
 
describe('POST /api/rounds/:id/holes/:holeNumber/shots (log a shot)', () => {
  const shotUrl = (round, n) => `${holeUrl(round, n)}/shots`;
  const location = { lat: 28.5862, lng: -81.3871, accuracy: 7 };
 
  test('logs a shot and returns it with a shotNumber', async () => {
    const { token, round } = await startRound();
    const res = await request(app)
      .post(shotUrl(round, 1))
      .set(auth(token))
      .send({ club: 'Driver', result: 'Draw', location });
 
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ shotNumber: 1, club: 'Driver', result: 'Draw', location, videoUrl: null });
    expect(res.body._id).toBeDefined();
    expect(res.body.loggedAt).toBeDefined();
  });
 
  test('numbers shots 1, 2, 3... per hole', async () => {
    const { token, round } = await startRound();
    const log = (n, club) => request(app).post(shotUrl(round, n)).set(auth(token)).send({ club, result: 'Pure' });
 
    expect((await log(1, 'Driver')).body.shotNumber).toBe(1);
    expect((await log(1, '7i')).body.shotNumber).toBe(2);
    expect((await log(2, '8i')).body.shotNumber).toBe(1); // a different hole starts again at 1
 
    const saved = (await request(app).get(`/api/rounds/${round._id}`).set(auth(token))).body;
    expect(saved.score[0].shots.map((s) => s.club)).toEqual(['Driver', '7i']);
  });
 
  test('location is optional', async () => {
    const { token, round } = await startRound();
    const res = await request(app).post(shotUrl(round, 1)).set(auth(token)).send({ club: 'PW', result: 'Fat' });
    expect(res.status).toBe(201);
    expect(res.body.location).toBeNull();
  });
 
  test.each([
    ['a missing club', { result: 'Pure' }],
    ['an unknown club', { club: 'Spoon', result: 'Pure' }],
    ['a missing result', { club: 'Driver' }],
    ['an unknown result', { club: 'Driver', result: 'Banana' }],
    ['a latitude out of range', { club: 'Driver', result: 'Pure', location: { lat: 123, lng: 0, accuracy: 5 } }],
    ['a location with no lng', { club: 'Driver', result: 'Pure', location: { lat: 28, accuracy: 5 } }]
  ])('returns 400 for %s', async (_name, body) => {
    const { token, round } = await startRound();
    const res = await request(app).post(shotUrl(round, 1)).set(auth(token)).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
 
  test('returns 400 for a hole that is not on the course', async () => {
    const { token, round } = await startRound();
    const res = await request(app).post(shotUrl(round, 9)).set(auth(token)).send({ club: 'Driver', result: 'Pure' });
    expect(res.status).toBe(400);
  });
});
 
describe('PATCH /api/rounds/:id (finish a round)', () => {
  test('completes the round, sets finishedAt and recalculates totals', async () => {
    const { token, round } = await startRound();
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
 
    const res = await request(app).patch(`/api/rounds/${round._id}`).set(auth(token)).send({ status: 'completed' });
 
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('completed');
    expect(res.body.finishedAt).toBeTypeOf('string');
    expect(res.body.totalStrokes).toBe(5);
    expect(res.body.holesPlayed).toBe(1);
  });
 
  test('returns 400 when no hole has been scored', async () => {
    const { token, round } = await startRound();
    const res = await request(app).patch(`/api/rounds/${round._id}`).set(auth(token)).send({ status: 'completed' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Score at least one hole before ending the round.');
  });
 
  test('returns 400 for any status other than completed', async () => {
    const { token, round } = await startRound();
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
    const res = await request(app).patch(`/api/rounds/${round._id}`).set(auth(token)).send({ status: 'in-progress' });
    expect(res.status).toBe(400);
  });
 
  test('ending a round twice keeps the first finish time', async () => {
    const { token, round } = await startRound();
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
    const first = await request(app).patch(`/api/rounds/${round._id}`).set(auth(token)).send({ status: 'completed' });
    const second = await request(app).patch(`/api/rounds/${round._id}`).set(auth(token)).send({ status: 'completed' });
    expect(second.status).toBe(200);
    expect(second.body.finishedAt).toBe(first.body.finishedAt);
  });
});
 
describe('GET /api/rounds and GET /api/rounds/:id', () => {
  test('lists only the logged-in user\'s rounds, newest first, with score details', async () => {
    const { token, course } = await startRound(); // oldest: still in progress
    const make = (date) =>
      request(app).post('/api/rounds').set(auth(token)).send({
        courseId: String(course._id),
        date,
        status: 'completed',
        score: [{ holeNumber: 1, par: 4, strokes: 4, putts: 1 }]
      });
    await make('2026-01-01T10:00:00.000Z');
    await make('2026-03-01T10:00:00.000Z');
 
    const res = await request(app).get('/api/rounds').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(3);
    // newest first: the in-progress round started "now", then March, then January
    expect(res.body[0].status).toBe('in-progress');
    expect(res.body[1].startedAt).toBe('2026-03-01T10:00:00.000Z');
    expect(res.body[2].startedAt).toBe('2026-01-01T10:00:00.000Z');
    expect(res.body[1].score[0]).toMatchObject({ par: 4, strokes: 4, putts: 1, shots: [] });
  });
 
  test('?status=completed filters to finished rounds', async () => {
    const { token, round } = await startRound();
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
    await startRound2(token);
 
    const res = await request(app).get('/api/rounds?status=completed').set(auth(token));
    expect(res.body).toHaveLength(0);
 
    await request(app).patch(`/api/rounds/${round._id}`).set(auth(token)).send({ status: 'completed' });
    const after = await request(app).get('/api/rounds?status=completed').set(auth(token));
    expect(after.body).toHaveLength(1);
    expect(after.body[0]._id).toBe(round._id);
  });
 
  test('returns 400 for an unknown status filter', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).get('/api/rounds?status=banana').set(auth(token));
    expect(res.status).toBe(400);
  });
 
  test('GET /api/rounds/:id returns one round', async () => {
    const { token, round } = await startRound();
    const res = await request(app).get(`/api/rounds/${round._id}`).set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body._id).toBe(round._id);
  });
 
  test('returns 401 without a token', async () => {
    expect((await request(app).get('/api/rounds')).status).toBe(401);
  });
});
 
// Starts a second round on the same course for a user who already has a token
async function startRound2(token) {
  const course = await Course.findOne({ courseName: 'Test Links' });
  return request(app).post('/api/rounds').set(auth(token)).send({ courseId: String(course._id) });
}
 
describe('DELETE /api/rounds/:id', () => {
  test('deletes the round and returns 204 with no body', async () => {
    const { token, round } = await startRound();
    const res = await request(app).delete(`/api/rounds/${round._id}`).set(auth(token));
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect((await request(app).get(`/api/rounds/${round._id}`).set(auth(token))).status).toBe(404);
  });
 
  test('returns 404 when deleting the same round twice', async () => {
    const { token, round } = await startRound();
    await request(app).delete(`/api/rounds/${round._id}`).set(auth(token));
    const res = await request(app).delete(`/api/rounds/${round._id}`).set(auth(token));
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Round not found.');
  });
});
 
describe('Rounds belong to one user', () => {
  test('another user gets 404 (not 403) on every round route, and nothing changes', async () => {
    const { token, round } = await startRound();
    const other = await registerAndGetToken({ login: 'other', email: 'other@example.com' });
    const url = `/api/rounds/${round._id}`;
 
    const attempts = [
      request(app).get(url).set(auth(other)),
      request(app).patch(url).set(auth(other)).send({ status: 'completed' }),
      request(app).delete(url).set(auth(other)),
      request(app).put(`${url}/holes/1`).set(auth(other)).send({ strokes: 4, putts: 1 }),
      request(app).post(`${url}/holes/1/shots`).set(auth(other)).send({ club: 'Driver', result: 'Pure' })
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Round not found.');
    }
 
    // The other user's list is empty and the owner's round is untouched
    expect((await request(app).get('/api/rounds').set(auth(other))).body).toEqual([]);
    const mine = (await request(app).get(url).set(auth(token))).body;
    expect(mine.score[0].shots).toEqual([]);
    expect(mine.holesPlayed).toBe(0);
  });
 
  test('a malformed round id returns 404', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).get('/api/rounds/not-an-id').set(auth(token));
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('Round not found.');
  });
});

// --- Course search with OpenStreetMap -------------------------------------

describe('Course search with OpenStreetMap (Photon)', () => {
  test('saves and returns courses Photon finds that we did not have', async () => {
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Bay Hill Club', 111, -81.51, 28.46)]));

    const res = await request(app).get('/api/courses/search?q=bay');
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.courseName)).toEqual(['Bay Hill Club']);

    const saved = await Course.findOne({ 'osm.id': 111 });
    expect(saved.osm.type).toBe('way');
    expect(saved.holesStatus).toBe('not-loaded');
    expect(saved.address).toBe('100 Golf Rd, Orlando, Florida 32816');
  });

  test('searching again does not save the same course twice', async () => {
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Bay Hill Club', 111, -81.51, 28.46)]));
    await request(app).get('/api/courses/search?q=bay');
    await request(app).get('/api/courses/search?q=bay');
    expect(await Course.countDocuments({ 'osm.id': 111 })).toBe(1);
  });

  test('a course already saved keeps its data', async () => {
    await Course.create({
      courseName: 'Bay Hill Club', osm: { type: 'way', id: 111 },
      location: { type: 'Point', coordinates: [-81.51, 28.46] },
      holesStatus: 'complete', holes: [{ number: 1, par: 4 }]
    });
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Bay Hill Club', 111, -81.51, 28.46)]));

    await request(app).get('/api/courses/search?q=bay');
    const saved = await Course.findOne({ 'osm.id': 111 });
    expect(saved.holesStatus).toBe('complete');
    expect(saved.holes.length).toBe(1);
  });

  test('with a location: Photon results come back closest first with distanceMeters', async () => {
    await seedCourses();
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Twin Pines Golf', 222, -81.21, 28.61)]));

    const res = await request(app).get(`/api/courses/search?q=twin&lat=${UCF.lat}&lng=${UCF.lng}`);
    expect(res.body.map((c) => c.courseName)).toEqual(['Twin Pines Golf', 'Twin Rivers Golf Club']);
    expect(Number.isInteger(res.body[0].distanceMeters)).toBe(true);
  });

  test('asks Photon for golf courses only, names the app, and limits the area when a location is sent', async () => {
    await request(app).get(`/api/courses/search?q=bay&lat=${UCF.lat}&lng=${UCF.lng}`);
    const [url, options] = fetchSpy.mock.calls[0];
    expect(url).toContain('osm_tag=leisure%3Agolf_course');
    expect(url).toContain('bbox=');
    expect(options.headers['User-Agent']).toContain('PinPointGolf');
  });

  test('does not ask Photon when the database already has 10 matches', async () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      courseName: `Golf ${i}`,
      location: { type: 'Point', coordinates: [UCF.lng + i * 0.001, UCF.lat] }
    }));
    await Course.insertMany(many);
    await request(app).get('/api/courses/search?q=golf');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('if Photon is down, search still answers from our own courses', async () => {
    await seedCourses();
    fetchSpy.mockRejectedValue(new Error('network down'));
    const res = await request(app).get('/api/courses/search?q=twin');
    expect(res.status).toBe(200);
    expect(res.body.map((c) => c.courseName)).toEqual(['Twin Rivers Golf Club']);
  });

  test('if Photon answers with an error status, search still works', async () => {
    await seedCourses();
    fetchSpy.mockResolvedValue({ ok: false, json: async () => ({}) });
    const res = await request(app).get('/api/courses/search?q=twin');
    expect(res.status).toBe(200);
  });

  // Twin Rivers from sampleCourses was added by hand: no osm id, but holes with yards
  test('a course we added by hand gets the osm id instead of a second copy', async () => {
    await seedCourses();
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('twin rivers golf club', 444, -81.177, 28.656)]));

    const res = await request(app).get('/api/courses/search?q=twin');
    expect(res.body.map((c) => c.courseName)).toEqual(['Twin Rivers Golf Club']);

    const all = await Course.find({ courseName: /twin rivers/i });
    expect(all.length).toBe(1);
    expect(all[0].osm.id).toBe(444);
    expect(all[0].holes[0].yards).toBe(405);   // the hand-added data is kept
  });

  test('searching again after linking still keeps one copy', async () => {
    await seedCourses();
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Twin Rivers Golf Club', 444, -81.177, 28.656)]));
    await request(app).get('/api/courses/search?q=twin');
    await request(app).get('/api/courses/search?q=twin');
    expect(await Course.countDocuments({ courseName: /twin rivers/i })).toBe(1);
  });

  test('same name but far away is a different course and is saved', async () => {
    await seedCourses();
    // About 30 km from the hand-added Twin Rivers
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Twin Rivers Golf Club', 555, -81.48, 28.656)]));
    await request(app).get('/api/courses/search?q=twin');
    expect(await Course.countDocuments({ courseName: /twin rivers/i })).toBe(2);
  });

  test('a different name close by is a different course and is saved', async () => {
    await seedCourses();
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse('Twin Rivers Practice Range', 666, -81.177, 28.656)]));
    await request(app).get('/api/courses/search?q=twin');
    expect(await Course.countDocuments({ courseName: /twin rivers/i })).toBe(2);
  });

  test('skips Photon results without a name', async () => {
    fetchSpy.mockResolvedValue(photonAnswer([photonCourse(undefined, 333, -81.5, 28.5)]));
    await request(app).get('/api/courses/search?q=golf');
    expect(await Course.countDocuments()).toBe(0);
  });
});

describe('utils/osm toCourse', () => {
  test('turns a Photon result into a course', () => {
    const c = toCourse(photonCourse('Bay Hill Club', 111, -81.51, 28.46));
    expect(c.courseName).toBe('Bay Hill Club');
    expect(c.osm).toEqual({ type: 'way', id: 111 });
    expect(c.location.coordinates).toEqual([-81.51, 28.46]);
    expect(c.address).toBe('100 Golf Rd, Orlando, Florida 32816');
  });

  test('leaves out missing address parts', () => {
    const c = toCourse(photonCourse('X', 1, 0, 0, { housenumber: undefined, street: undefined }));
    expect(c.address).toBe('Orlando, Florida 32816');
  });
});

// --- Holes from OpenStreetMap (Overpass) -----------------------------------

// What Overpass sends back: one way per hole, tee to green
const overpassAnswer = (elements) => ({
  ok: true,
  json: async () => ({ elements })
});
const overpassHole = (ref, par) => ({
  type: 'way',
  tags: { golf: 'hole', ref: String(ref), par: String(par) },
  geometry: [{ lat: 28.57, lon: -81.39 }, { lat: 28.5733, lon: -81.39 }]
});
const eighteenHoles = () => Array.from({ length: 18 }, (_, i) => overpassHole(i + 1, 4));

// A course saved from Photon: OSM identity, no holes yet
const createOsmCourse = () => Course.create({
  courseName: 'Dubsdread Golf Course',
  osm: { type: 'way', id: 999 },
  location: { type: 'Point', coordinates: [-81.39, 28.57] },
  holesStatus: 'not-loaded',
  holes: []
});

describe('GET /api/courses/:id loads holes from OpenStreetMap', () => {
  test('first visit to a not-loaded course: loads the holes, saves them, returns them', async () => {
    const course = await createOsmCourse();
    fetchSpy.mockResolvedValue(overpassAnswer(eighteenHoles()));

    const res = await request(app).get(`/api/courses/${course._id}`);
    expect(res.status).toBe(200);
    expect(res.body.holesStatus).toBe('complete');
    expect(res.body.holes.length).toBe(18);
    expect(res.body.numberOfHoles).toBe(18);
    expect(res.body.par).toBe(72);

    const saved = await Course.findById(course._id);
    expect(saved.holesStatus).toBe('complete');
    expect(saved.holes.length).toBe(18);
  });

  test('second visit does not ask Overpass again', async () => {
    const course = await createOsmCourse();
    fetchSpy.mockResolvedValue(overpassAnswer(eighteenHoles()));

    await request(app).get(`/api/courses/${course._id}`);
    await request(app).get(`/api/courses/${course._id}`);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test('Overpass down: still 200, and the course stays not-loaded so it is retried', async () => {
    const course = await createOsmCourse();
    fetchSpy.mockRejectedValue(new Error('network down'));

    const res = await request(app).get(`/api/courses/${course._id}`);
    expect(res.status).toBe(200);
    expect(res.body.holes).toEqual([]);

    const saved = await Course.findById(course._id);
    expect(saved.holesStatus).toBe('not-loaded');
  });

  test('OSM has no holes for the course: saved as none, not retried', async () => {
    const course = await createOsmCourse();
    fetchSpy.mockResolvedValue(overpassAnswer([]));

    const res = await request(app).get(`/api/courses/${course._id}`);
    expect(res.body.holesStatus).toBe('none');
    await request(app).get(`/api/courses/${course._id}`);
    expect(fetchSpy).toHaveBeenCalledTimes(1);
  });

  test('a course that already has its holes never calls Overpass', async () => {
    const [course] = await seedCourses();
    const res = await request(app).get(`/api/courses/${course._id}`);
    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
// --- Swing videos -----------------------------------------------------------

// The first bytes of a QuickTime file: a box whose type (bytes 4-7) is 'ftyp'
const fakeVideo = (size = 2000) =>
  Buffer.concat([Buffer.from([0, 0, 0, 0x14]), Buffer.from('ftypqt  '), Buffer.alloc(size)]);

const videoFiles = () => fs.readdirSync(videoDir);

// A round with one logged shot on hole 1
const roundWithShot = async () => {
  const { token, round } = await startRound();
  const shot = (await request(app).post(`${holeUrl(round, 1)}/shots`).set(auth(token))
    .send({ club: 'Driver', result: 'Pure' })).body;
  const url = `${holeUrl(round, 1)}/shots/${shot._id}/video`;
  return { token, round, shot, url };
};

const upload = (url, token, body = fakeVideo(), type = 'video/quicktime', name = 'swing.mov') =>
  request(app).post(url).set(auth(token)).attach('video', body, { filename: name, contentType: type });

describe('POST /api/rounds/:id/holes/:holeNumber/shots/:shotId/video (swing video)', () => {
  afterEach(async () => {
    await Round.deleteMany({});
    for (const f of videoFiles()) fs.rmSync(path.join(videoDir, f));
    vi.restoreAllMocks();
  });

  test('saves the file on disk, puts its URL on the shot and serves it', async () => {
    const { token, round, shot, url } = await roundWithShot();
    const body = fakeVideo(5000);

    const res = await upload(url, token, body);

    expect(res.status).toBe(200);
    expect(res.body.videoUrl).toMatch(/^\/api\/videos\/[0-9a-f-]{36}\.mov$/);
    expect(videoFiles()).toHaveLength(1);

    const saved = (await request(app).get(`/api/rounds/${round._id}`).set(auth(token))).body;
    const savedShot = saved.score[0].shots.find((s) => s._id === shot._id);
    expect(savedShot.videoUrl).toBe(res.body.videoUrl);
    expect(savedShot.videoBytes).toBe(body.length);

    const served = await request(app).get(res.body.videoUrl).buffer(true).parse((r, cb) => {
      const chunks = [];
      r.on('data', (c) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(served.status).toBe(200);
    expect(Buffer.compare(served.body, body)).toBe(0);
  });

  test('replacing a video deletes the old file', async () => {
    const { token, url } = await roundWithShot();
    const first = (await upload(url, token)).body.videoUrl;
    const second = (await upload(url, token)).body.videoUrl;
    expect(second).not.toBe(first);
    expect(videoFiles()).toEqual([path.basename(second)]);
  });

  test('deleting the round deletes its video files', async () => {
    const { token, round, url } = await roundWithShot();
    await upload(url, token);
    expect(videoFiles()).toHaveLength(1);
    expect((await request(app).delete(`/api/rounds/${round._id}`).set(auth(token))).status).toBe(204);
    expect(videoFiles()).toHaveLength(0);
  });

  test('returns 400 with no file, a non-video type, or contents that are not a video', async () => {
    const { token, url } = await roundWithShot();
    expect((await request(app).post(url).set(auth(token))).status).toBe(400);
    expect((await upload(url, token, Buffer.from('hello'), 'text/plain', 'a.txt')).status).toBe(400);
    const fake = await upload(url, token, Buffer.from('definitely not a movie file'), 'video/mp4', 'a.mp4');
    expect(fake.status).toBe(400);
    expect(fake.body.error).toBe('That file is not a video (MP4 or MOV).');
    expect(videoFiles()).toHaveLength(0);
  });

  test('returns 413 for a file over 15 MB and keeps nothing on disk', async () => {
    const { token, url } = await roundWithShot();
    const res = await upload(url, token, fakeVideo(15 * 1024 * 1024));
    expect(res.status).toBe(413);
    expect(videoFiles()).toHaveLength(0);
  });

  test('returns 404 for a shot that does not exist or a round that is not yours', async () => {
    const { token, round, url } = await roundWithShot();
    const badShot = `${holeUrl(round, 1)}/shots/${new mongoose.Types.ObjectId()}/video`;
    expect((await upload(badShot, token)).status).toBe(404);

    // Register doesn't return a token any more (the email must be verified first)
    const otherToken = await registerAndGetToken({ login: 'someoneelse', email: 'else@example.com' });
    expect((await upload(url, otherToken)).status).toBe(404);
    expect(videoFiles()).toHaveLength(0);
  });

  test("returns 507 once the user's 500 MB of videos is used up", async () => {
    const { token, round, url } = await roundWithShot();
    // Another shot already holds 500 MB of video
    await Round.updateOne(
      { _id: round._id },
      { $push: { 'score.1.shots': { shotNumber: 1, club: 'Driver', result: 'Pure', videoUrl: '/api/videos/old.mov', videoBytes: 500 * 1024 * 1024 } } }
    );
    const res = await upload(url, token);
    expect(res.status).toBe(507);
    expect(res.body.error).toMatch(/500 MB/);
    expect(videoFiles()).toHaveLength(0);
  });

  test('returns 507 when the server has less than 2 GB free', async () => {
    const { token, url } = await roundWithShot();
    vi.spyOn(fs.promises, 'statfs').mockResolvedValue({ bavail: 1000, bsize: 4096 });
    const res = await upload(url, token);
    expect(res.status).toBe(507);
    expect(videoFiles()).toHaveLength(0);
  });
});

afterAll(() => {
  fs.rmSync(videoDir, { recursive: true, force: true });
});

describe('POST /api/auth/refresh', () => {
  test('returns a new working token and the user', async () => {
    const token = await registerAndGetToken();
    const res = await request(app).post('/api/auth/refresh').set(auth(token));
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.login).toBe('tester');
    expect(res.body.user.password).toBeUndefined();
    const me = await request(app).get('/api/auth/me').set(auth(res.body.token));
    expect(me.status).toBe(200);
  });

  test('the new token lasts a full lifetime from now', async () => {
    const token = await registerAndGetToken();
    const old = jwt.decode(token);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 30 * 60 * 1000);
    try {
      const res = await request(app).post('/api/auth/refresh').set(auth(token));
      expect(jwt.decode(res.body.token).exp).toBeGreaterThan(old.exp);
    } finally {
      vi.useRealTimers();
    }
  });

  test('returns 401 without a token or with an expired one', async () => {
    expect((await request(app).post('/api/auth/refresh')).status).toBe(401);
    const user = await User.create({ ...newUser, emailVerified: true });
    const expired = jwt.sign({ sub: String(user._id) }, 'test-secret', { expiresIn: -10 });
    expect((await request(app).post('/api/auth/refresh').set(auth(expired))).status).toBe(401);
  });

  test('returns 404 when the account no longer exists', async () => {
    const token = await registerAndGetToken();
    await User.deleteMany({});
    expect((await request(app).post('/api/auth/refresh').set(auth(token))).status).toBe(404);
  });
});

describe('DELETE /api/rounds/:id/holes/:holeNumber/shots/:shotId (delete a shot)', () => {
  afterEach(async () => {
    await Round.deleteMany({});
    for (const f of videoFiles()) fs.rmSync(path.join(videoDir, f));
  });

  const logThree = async () => {
    const { token, round } = await startRound();
    const shots = [];
    for (const club of ['Driver', '7i', 'PW']) {
      shots.push((await request(app).post(`${holeUrl(round, 1)}/shots`).set(auth(token))
        .send({ club, result: 'Pure' })).body);
    }
    return { token, round, shots };
  };

  test('removes the shot and numbers the others again', async () => {
    const { token, round, shots } = await logThree();
    const res = await request(app).delete(`${holeUrl(round, 1)}/shots/${shots[1]._id}`).set(auth(token));
    expect(res.status).toBe(200);
    const left = res.body.score[0].shots;
    expect(left.map((s) => s.club)).toEqual(['Driver', 'PW']);
    expect(left.map((s) => s.shotNumber)).toEqual([1, 2]);
  });

  test('takes a stroke off a scored hole and updates the totals', async () => {
    const { token, round, shots } = await logThree();
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 5, putts: 2 });
    const res = await request(app).delete(`${holeUrl(round, 1)}/shots/${shots[0]._id}`).set(auth(token));
    expect(res.body.score[0].strokes).toBe(4);
    expect(res.body.score[0].putts).toBe(2);
    expect(res.body.totalStrokes).toBe(4);
  });

  test('a scored hole left with no strokes goes back to unscored', async () => {
    const { token, round } = await startRound();
    const shot = (await request(app).post(`${holeUrl(round, 1)}/shots`).set(auth(token))
      .send({ club: 'Driver', result: 'Pure' })).body;
    await request(app).put(holeUrl(round, 1)).set(auth(token)).send({ strokes: 1, putts: 0 });
    const res = await request(app).delete(`${holeUrl(round, 1)}/shots/${shot._id}`).set(auth(token));
    expect(res.body.score[0].strokes).toBeNull();
    expect(res.body.holesPlayed).toBe(0);
  });

  test('deletes the shot\'s swing video file', async () => {
    const { token, round, url } = await roundWithShot();
    await upload(url, token);
    expect(videoFiles()).toHaveLength(1);
    const shotId = url.split('/shots/')[1].split('/')[0];
    const res = await request(app).delete(`${holeUrl(round, 1)}/shots/${shotId}`).set(auth(token));
    expect(res.status).toBe(200);
    expect(videoFiles()).toHaveLength(0);
  });

  test('returns 404 for an unknown shot or another user\'s round', async () => {
    const { token, round, shots } = await logThree();
    const missing = new mongoose.Types.ObjectId();
    expect((await request(app).delete(`${holeUrl(round, 1)}/shots/${missing}`).set(auth(token))).status).toBe(404);
    const other = await registerAndGetToken({ login: 'other', email: 'other@example.com' });
    expect((await request(app).delete(`${holeUrl(round, 1)}/shots/${shots[0]._id}`).set(auth(other))).status).toBe(404);
  });

  test('returns 400 for a hole that is not on the course', async () => {
    const { token, round, shots } = await logThree();
    expect((await request(app).delete(`${holeUrl(round, 9)}/shots/${shots[0]._id}`).set(auth(token))).status).toBe(400);
  });
});
