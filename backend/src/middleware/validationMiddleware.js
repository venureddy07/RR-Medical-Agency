/**
 * Dynamic input validation helper middleware.
 * Validates request body properties against required field lists.
 */
export const validateBody = (requiredFields) => {
  return (req, res, next) => {
    const missingFields = [];
    
    for (let field of requiredFields) {
      if (req.body[field] === undefined || req.body[field] === null || req.body[field] === '') {
        missingFields.push(field);
      }
    }

    if (missingFields.length > 0) {
      return res.status(400).json({
        message: `Missing required field(s): ${missingFields.join(', ')}`
      });
    }

    next();
  };
};

export default validateBody;
