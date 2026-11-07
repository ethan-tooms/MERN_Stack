const mongoose = require("mongoose");
const Course = require("../models/course");

const courses = [
    {
        courseName: "Dubsdread Golf Course", 
        address: "549 W Par St, Orlando, FL 32804", 
        location: { type: "Point", coordinates: [(28.582884440411796, -81.38707701727697)]},
        // TODO: Split into two separate entries for holeNumber and par
        holes:[{number: 18, par: 70, yards: 6500}] // TODO: Add yards to the schema and add it to the seed data
    },
    {
        courseName: "Winter Park Golf Course",
        address: "761 Old England Ave, Winter Park, FL 32789",
        location: {type: "Point", coordinates: [(28.603734180657018, -81.34846736732531)]},
        holes:[{number: 9, par: 35}]
    },
    {
        courseName: "Twin Rivers Golf Club",
        address: "2100 Ekana Dr, Oviedo, FL 32765",
        location: {type: "Point", coordinates: [(28.655854640988856, -81.1762319143204)]},
        holes:[{number: 18, par: 72}]
    },
    {
        courseName: "Tuscawilla Country Club",
        address: "1500 Winter Springs Blvd, Winter Springs, FL 32708",
        location: {type: "Point", coordinates: [(28.691180535541424, -81.2492703182497)]},
        holes:[{number: 18, par: 72}]
    },
    {
        courseName: "Casselberry Golf Club",
        address: "300 S Triplet Lake Dr, Casselberry, FL 32707",
        location: {type: "Point", coordinates: [(28.680648528802802, -81.33073361416399)]},
        holes:[{number: 18, par: 69}]
    }
]