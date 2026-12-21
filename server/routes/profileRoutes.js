const express = require('express');
const router = express.Router();

const verifyToken = require('../middleware/verifyToken');
const validate = require('../middleware/validate');
const { paginationQuerySchema } = require('../utils/validators');
const {
    getProfileMe,
    getMyExperiences,
    getMyBookmarks
} = require('../controllers/profileController');

router.use(verifyToken);

router.get('/me', getProfileMe);
router.get('/experiences', validate(paginationQuerySchema, 'query'), getMyExperiences);
router.get('/bookmarks', validate(paginationQuerySchema, 'query'), getMyBookmarks);

module.exports = router;
