"use strict";

const jwt = require("jsonwebtoken");

const JWT_ALGORITHM = "HS256";

function createAuthenticate(jwtSecret) {
  return function authenticateToken(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({
        message: "Token não informado."
      });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
      return res.status(401).json({
        message: "Token inválido."
      });
    }

    try {
      req.user = jwt.verify(token, jwtSecret, {
        algorithms: [JWT_ALGORITHM]
      });

      return next();
    } catch (error) {
      return res.status(401).json({
        message: "Token inválido ou expirado."
      });
    }
  };
}

function signToken(user, jwtSecret) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email
    },
    jwtSecret,
    {
      algorithm: JWT_ALGORITHM,
      expiresIn: "7d"
    }
  );
}

module.exports = { createAuthenticate, signToken, JWT_ALGORITHM };
