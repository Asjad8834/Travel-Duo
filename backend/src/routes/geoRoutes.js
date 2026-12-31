const express = require('express');
const router = express.Router();
const { searchPlaces, computeRoute } = require('../controllers/geoController');

router.get('/search', searchPlaces);
router.post('/route', computeRoute);

module.exports = router;
