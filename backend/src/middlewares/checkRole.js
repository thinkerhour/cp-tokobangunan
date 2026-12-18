const roleGuard = (roles = []) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Tidak terautentikasi' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Akses ditolak: hak akses tidak mencukupi' });
    }
    next();
  };
};

module.exports = { roleGuard };
