const express = require('express');
const router = express.Router();

const verifyToken = require('../middleware/verifyToken');
const validate = require('../middleware/validate');
const { experienceIdParamSchema } = require('../utils/validators');
const { addBookmark, removeBookmark } = require('../controllers/bookmarkController');

router.post('/:experienceId', verifyToken, validate(experienceIdParamSchema, 'params'), addBookmark);
router.delete('/:experienceId', verifyToken, validate(experienceIdParamSchema, 'params'), removeBookmark);

module.exports = router;
