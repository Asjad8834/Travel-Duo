const express = require('express');
const router = express.Router();
const {
  adminLogin,
  getOverview,
  listUsers,
  updateUser,
  deleteUser,
  listTrips,
  updateTrip,
  deleteTrip,
  notifyUsers,
  listNotifications,
  deleteNotification,
} = require('../controllers/adminController');
const { requireAdmin } = require('../middleware/auth');

router.post('/login', adminLogin);

router.use(requireAdmin);

router.get('/overview', getOverview);
router.get('/users', listUsers);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);
router.get('/trips', listTrips);
router.patch('/trips/:id', updateTrip);
router.delete('/trips/:id', deleteTrip);
router.post('/notify', notifyUsers);
router.get('/notifications', listNotifications);
router.delete('/notifications/:id', deleteNotification);

module.exports = router;
