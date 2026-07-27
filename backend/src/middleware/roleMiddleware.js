export const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Not authenticated.' });
    }

    let hasRole = allowedRoles.includes(req.user.role) || 
                  (req.user.secondary_role && allowedRoles.includes(req.user.secondary_role));

    // Check Delegated Admin Authority status dynamically
    const canReceiveDelegation = ['ORDER_MANAGER', 'INVENTORY_MANAGER', 'DELIVERY_MANAGER'].includes(req.user.role);
    if (!hasRole && allowedRoles.includes('ADMIN') && req.user.admin_authority === 1 && canReceiveDelegation) {
      hasRole = true;
    }

    if (!hasRole) {
      return res.status(403).json({ 
        message: `Forbidden: Access denied for your role context.` 
      });
    }

    next();
  };
};

export default authorize;
