require('dotenv').config();
const mongoose = require('mongoose');
const Round = require('../models/Round');

mongoose.connect(process.env.MONGODB_URI)
    .then(async () => {
        const db = mongoose.connection.db;
        
        // Seed test user with rounds
        const user = await db.collection('users').findOne({
            login: 'test'
        });

        // Seed courses for user
        const dubsdread = await db.collection('courses').findOne({
            courseName: 'Dubsdread Golf Course',
            address: '549 W Par St, Orlando, FL 32804'
        });

        const winterPark = await db.collection('courses').findOne({
            courseName: 'Winter Park Golf Course',
            address: '761 Old England Ave, Winter Park, FL 32789'
        });

        if (!user || !dubsdread || !winterPark) {
            throw new Error('User "test" or one of the courses is missing');
        }

        // Seed rounds for user
        const rounds = [
            {
                userId: user._id,
                courseId: dubsdread._id,
                courseName: 'Dubsdread Golf Course',
                date: new Date('2026-11-01T14:00:00Z'),
                startedAt: new Date('2026-11-01T14:00:00Z'),
                finishedAt: new Date('2026-11-01T18:00:00Z'),
                status: 'completed',
                totalStrokes: 85,
                totalPutts: 33,
                totalPar: 70,
                holesPlayed: 18,
                score: [
                    { holeNumber: 1, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                     },
                    { holeNumber: 2, par: 4, parEstimated: false, strokes: 5, putts: 2, 
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                    },
                    { holeNumber: 3, par: 3, parEstimated: false, strokes: 3, putts: 1, 
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 4, par: 4, parEstimated: false, strokes: 6, putts: 3, 
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 5, par: 3, parEstimated: false, strokes: 4, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 6, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 7, par: 4, parEstimated: false, strokes: 4, putts: 1,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 8, par: 5, parEstimated: false, strokes: 6, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 9, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 10, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 11, par: 4, parEstimated: false, strokes: 4, putts: 1,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 12, par: 3, parEstimated: false, strokes: 4, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 13, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 14, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 15, par: 3, parEstimated: false, strokes: 3, putts: 1,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 16, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 17, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 18, par: 5, parEstimated: false, strokes: 6, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     }
                ]
            },
            {
                userId: user._id,
                courseId: winterPark._id,
                courseName: 'Winter Park Golf Course',
                date: new Date('2026-11-02T14:00:00Z'),
                startedAt: new Date('2026-11-02T14:00:00Z'),
                finishedAt: new Date('2026-11-02T16:00:00Z'),
                status: 'completed',
                totalStrokes: 42,
                totalPutts: 16,
                totalPar: 35,
                holesPlayed: 9,
                score: [
                    { holeNumber: 1, par: 4, parEstimated: false, strokes: 5, putts: 2, 
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ] 
                     },
                    { holeNumber: 2, par: 3, parEstimated: false, strokes: 3, putts: 1,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 3, par: 5, parEstimated: false, strokes: 6, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 4, par: 5, parEstimated: false, strokes: 6, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 5, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 6, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 7, par: 3, parEstimated: false, strokes: 4, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 8, par: 3, parEstimated: false, strokes: 3, putts: 1,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    },
                    { holeNumber: 9, par: 4, parEstimated: false, strokes: 5, putts: 2,
                        shots: [
                            {
                                shotNumber: 1,
                                club: 'Driver',
                                result: 'Pure',
                                location: null,
                                videoUrl: null,
                                loggedAt: new Date('2026-11-01T14:02:00Z')
                            }
                        ]
                    }
                ]
            }
        ];

        await Round.insertMany(rounds);
        console.log('Two rounds seeded for user "test".');
    })
    .catch(err => {
        console.error('Seeding failed:', err.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());