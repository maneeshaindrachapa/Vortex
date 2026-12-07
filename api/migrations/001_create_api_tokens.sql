CREATE TABLE api_token (
    tokenHash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    createdAt DATETIME NOT NULL,
    expiresAt DATETIME NOT NULL,
    revokedAt DATETIME NULL,
    INDEX api_token_expires_idx (expiresAt),
    INDEX api_token_username_idx (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
