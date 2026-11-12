import { describe, test, beforeAll, afterAll, afterEach, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User, Course } from '../models';
import { CLUBS, isValidEmail, normalizePhone, isValidBag } from '../utils/validate';

let mongoServer;
let app;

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

// Registers a user and returns their token
const registerAndGetToken = async () => (await register()).body.token;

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
  test('creates a user and returns 201, a message, a token and the user', async () => {
    const res = await register();

    expect(res.status).toBe(201);
    expect(res.body.message).toBe('User successfully registered');
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.login).toBe('tester');
  });

  test('never returns the password', async () => {
    const res = await register();
    expect(res.body.user.password).toBeUndefined();
  });

  test('the token belongs to the new user', async () => {
    const res = await register();
    const payload = jwt.verify(res.body.token, 'test-secret');
    expect(payload.sub).toBe(res.body.user.id);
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
      ['bag', 'email', 'firstName', 'id', 'lastName', 'login', 'phone'].sort()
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
    await register();
    const res = await login({ login: 'tester', password: 'secret123' });

    expect(res.status).toBe(200);
    expect(res.body.message).toBe('User logged in');
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.login).toBe('tester');
    expect(res.body.user.email).toBe('tester@example.com');
    expect(res.body.user.password).toBeUndefined();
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
    await register({ phone: '4075550100' });
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.body.user.id).toBeDefined();
    expect(res.body.user.phone).toBe('(407) 555-0100');
    expect(res.body.user.bag.length).toBe(13);
    expect(res.body.user.role).toBeUndefined();
  });
  test('returns the same user shape as register, with bag and phone', async () => {
    await register({ phone: '4075550100' });
    const res = await login({ login: 'tester', password: 'secret123' });
    expect(res.body.user.id).toBeDefined();
    expect(res.body.user.phone).toBe('(407) 555-0100');
    expect(res.body.user.bag.length).toBe(13);
    expect(res.body.user.role).toBeUndefined();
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