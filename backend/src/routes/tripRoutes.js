const express = require('express');
const router = express.Router();
const {
  getExploreTrips,
  getMyTrips,
  getTripBySlug,
  createTrip,
  updateTrip,
  deleteTrip,
  toggleLike,
  getPassportStats,
} = require('../controllers/tripController');
const { requireAuth } = require('../middleware/auth');

router.get('/explore', getExploreTrips);
router.get('/share/:slug', getTripBySlug);
router.get('/passport', requireAuth, getPassportStats);
router.get('/', requireAuth, getMyTrips);
router.post('/', requireAuth, createTrip);
router.put('/:id', requireAuth, updateTrip);
router.delete('/:id', requireAuth, deleteTrip);
router.post('/:id/like', requireAuth, toggleLike);

module.exports = router;
