require('dotenv').config();
const mongoose = require("mongoose");
const Course = require("../models/Course");

const courses = [
    {
        courseName: 'Dubsdread Golf Course',
        address: '549 W Par St, Orlando, FL 32804',
        location: {
            type: 'Point',
            coordinates: [-81.38707701727697, 28.582884440411796]
        },
        numberOfHoles: 18,
        par: 70,
        holes: [
            { number: 1, par: 4, yards: 353 },
            { number: 2, par: 4, yards: 413 },
            { number: 3, par: 3, yards: 188 },
            { number: 4, par: 4, yards: 435 },
            { number: 5, par: 3, yards: 137 },
            { number: 6, par: 4, yards: 353 },
            { number: 7, par: 4, yards: 366 },
            { number: 8, par: 5, yards: 514 },
            { number: 9, par: 4, yards: 328 },
            { number: 10, par: 4, yards: 293 },
            { number: 11, par: 4, yards: 343 },
            { number: 12, par: 3, yards: 155 },
            { number: 13, par: 4, yards: 350 },
            { number: 14, par: 4, yards: 396 },
            { number: 15, par: 3, yards: 165 },
            { number: 16, par: 4, yards: 436 },
            { number: 17, par: 4, yards: 413 },
            { number: 18, par: 5, yards: 515 }
        ]
    },
    {
        courseName: 'Winter Park Golf Course',
        address: '761 Old England Ave, Winter Park, FL 32789',
        location: {
            type: 'Point',
            coordinates: [-81.34846736732531, 28.603734180657018]
        },
        numberOfHoles: 9,
        par: 35,
        holes: [
            { number: 1, par: 4, yards: 241 },
            { number: 2, par: 3, yards: 146 },
            { number: 3, par: 5, yards: 430 },
            { number: 4, par: 5, yards: 495 },
            { number: 5, par: 4, yards: 354 },
            { number: 6, par: 4, yards: 262 },
            { number: 7, par: 3, yards: 179 },
            { number: 8, par: 3, yards: 145 },
            { number: 9, par: 4, yards: 228 }
        ]
    },
    {
        courseName: 'Twin Rivers Golf Club',
        address: '2100 Ekana Dr, Oviedo, FL 32765',
        location: {
            type: 'Point',
            coordinates: [-81.1762319143204, 28.655854640988856]
        },
        numberOfHoles: 18,
        par: 72,
        holes: [
            { number: 1, par: 4, yards: 405 },
            { number: 2, par: 5, yards: 523 },
            { number: 3, par: 3, yards: 178 },
            { number: 4, par: 4, yards: 340 },
            { number: 5, par: 4, yards: 409 },
            { number: 6, par: 4, yards: 382 },
            { number: 7, par: 3, yards: 168 },
            { number: 8, par: 4, yards: 370 },
            { number: 9, par: 5, yards: 522 },
            { number: 10, par: 4, yards: 425 },
            { number: 11, par: 4, yards: 346 },
            { number: 12, par: 3, yards: 197 },
            { number: 13, par: 5, yards: 544 },
            { number: 14, par: 4, yards: 365 },
            { number: 15, par: 3, yards: 176 },
            { number: 16, par: 4, yards: 385 },
            { number: 17, par: 5, yards: 529 },
            { number: 18, par: 4, yards: 386 }
        ]
    },
    {
        courseName: 'Tuscawilla Country Club',
        address: '1500 Winter Springs Blvd, Winter Springs, FL 32708',
        location: {
            type: 'Point',
            coordinates: [-81.2492703182497, 28.691180535541424]
        },
        numberOfHoles: 18,
        par: 72,
        holes: [
            { number: 1, par: 4, yards: 402 },
            { number: 2, par: 5, yards: 544 },
            { number: 3, par: 3, yards: 150 },
            { number: 4, par: 4, yards: 402 },
            { number: 5, par: 4, yards: 356 },
            { number: 6, par: 3, yards: 190 },
            { number: 7, par: 5, yards: 538 },
            { number: 8, par: 4, yards: 418 },
            { number: 9, par: 4, yards: 394 },
            { number: 10, par: 4, yards: 407 },
            { number: 11, par: 5, yards: 532 },
            { number: 12, par: 4, yards: 380 },
            { number: 13, par: 3, yards: 214 },
            { number: 14, par: 4, yards: 408 },
            { number: 15, par: 4, yards: 335 },
            { number: 16, par: 3, yards: 198 },
            { number: 17, par: 5, yards: 578 },
            { number: 18, par: 4, yards: 405 }
        ]
    },
    {
        courseName: 'Casselberry Golf Club',
        address: '300 S Triplet Lake Dr, Casselberry, FL 32707',
        location: {
            type: 'Point',
            coordinates: [-81.33073361416399, 28.680648528802802]
        },
        numberOfHoles: 18,
        par: 69,
        holes: [
            { number: 1, par: 5, yards: 426 },
            { number: 2, par: 4, yards: 262 },
            { number: 3, par: 4, yards: 340 },
            { number: 4, par: 4, yards: 334 },
            { number: 5, par: 3, yards: 99 },
            { number: 6, par: 5, yards: 474 },
            { number: 7, par: 4, yards: 333 },
            { number: 8, par: 3, yards: 151 },
            { number: 9, par: 4, yards: 280 },
            { number: 10, par: 4, yards: 241 },
            { number: 11, par: 3, yards: 162 },
            { number: 12, par: 4, yards: 301 },
            { number: 13, par: 4, yards: 247 },
            { number: 14, par: 4, yards: 324 },
            { number: 15, par: 3, yards: 159 },
            { number: 16, par: 4, yards: 248 },
            { number: 17, par: 4, yards: 287 },
            { number: 18, par: 3, yards: 127 }
        ]
    },
    {
        courseName: 'Winter Park Pines Golf Club',
        address: '950 S Ranger Blvd, Winter Park, FL 32792',
        location: {
            type: 'Point',
            coordinates: [-81.310985, 28.585358]
        },
        numberOfHoles: 18,
        par: 70,
        // Blue tees
        holes: [
            { number: 1, par: 5, yards: 387 },
            { number: 2, par: 4, yards: 305 },
            { number: 3, par: 4, yards: 266 },
            { number: 4, par: 4, yards: 343 },
            { number: 5, par: 3, yards: 155 },
            { number: 6, par: 4, yards: 226 },
            { number: 7, par: 3, yards: 161 },
            { number: 8, par: 3, yards: 210 },
            { number: 9, par: 4, yards: 328 },
            { number: 10, par: 4, yards: 362 },
            { number: 11, par: 4, yards: 283 },
            { number: 12, par: 4, yards: 375 },
            { number: 13, par: 3, yards: 150 },
            { number: 14, par: 4, yards: 398 },
            { number: 15, par: 4, yards: 326 },
            { number: 16, par: 5, yards: 464 },
            { number: 17, par: 3, yards: 153 },
            { number: 18, par: 5, yards: 462 }
        ]
    },
    {
        courseName: 'Stoneybrook East Golf Club',
        address: '2900 Northampton Ave, Orlando, FL 32828',
        location: {
            type: 'Point',
            coordinates: [-81.179870, 28.512068]
        },
        numberOfHoles: 18,
        par: 72,
        // Black tees
        holes: [
            { number: 1, par: 4, yards: 380 },
            { number: 2, par: 4, yards: 425 },
            { number: 3, par: 3, yards: 182 },
            { number: 4, par: 5, yards: 559 },
            { number: 5, par: 4, yards: 363 },
            { number: 6, par: 3, yards: 196 },
            { number: 7, par: 4, yards: 403 },
            { number: 8, par: 5, yards: 551 },
            { number: 9, par: 4, yards: 346 },
            { number: 10, par: 4, yards: 390 },
            { number: 11, par: 5, yards: 554 },
            { number: 12, par: 3, yards: 177 },
            { number: 13, par: 4, yards: 420 },
            { number: 14, par: 5, yards: 525 },
            { number: 15, par: 3, yards: 157 },
            { number: 16, par: 4, yards: 445 },
            { number: 17, par: 4, yards: 365 },
            { number: 18, par: 4, yards: 404 }
        ]
    },
    {
        courseName: 'North Shore Golf Club',
        address: '11507 N Shore Golf Club Blvd, Orlando, FL 32832',
        location: {
            type: 'Point',
            coordinates: [-81.220741, 28.401756]
        },
        numberOfHoles: 18,
        par: 72,
        // Black tees
        holes: [
            { number: 1, par: 4, yards: 301 },
            { number: 2, par: 4, yards: 382 },
            { number: 3, par: 4, yards: 454 },
            { number: 4, par: 4, yards: 424 },
            { number: 5, par: 4, yards: 367 },
            { number: 6, par: 3, yards: 235 },
            { number: 7, par: 5, yards: 559 },
            { number: 8, par: 3, yards: 138 },
            { number: 9, par: 5, yards: 611 },
            { number: 10, par: 4, yards: 364 },
            { number: 11, par: 5, yards: 569 },
            { number: 12, par: 4, yards: 417 },
            { number: 13, par: 4, yards: 400 },
            { number: 14, par: 3, yards: 170 },
            { number: 15, par: 5, yards: 525 },
            { number: 16, par: 4, yards: 320 },
            { number: 17, par: 3, yards: 201 },
            { number: 18, par: 4, yards: 461 }
        ]
    }
];


// Connect to Atlas and save seeded courses
async function seedCourses() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        for (const course of courses) {
            await Course.findOneAndUpdate(
                {
                    courseName: course.courseName,
                    address: course.address
                },
                { $set: course },
                { upsert: true, runValidators: true }
            );
        }

        console.log('Courses seeded successfully');
    } catch (err) {
        console.error('Error seeding courses:', err.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect();
    }
}

seedCourses();