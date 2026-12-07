DROP TABLE IF EXISTS forgetpassword;
DROP TABLE IF EXISTS api_token;
DROP TABLE IF EXISTS voters;
DROP TABLE IF EXISTS votingoption;
DROP TABLE IF EXISTS votingballot;
DROP TABLE IF EXISTS user;
DROP TABLE IF EXISTS organization;

CREATE TABLE organization (
    organizationID INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    organizationRegNo VARCHAR(100) NOT NULL,
    organizationName VARCHAR(255) NOT NULL,
    organizationAddress VARCHAR(512) NOT NULL,
    organizationAccepted TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE user (
    username VARCHAR(100) NOT NULL PRIMARY KEY,
    firstname VARCHAR(100) NOT NULL,
    lastname VARCHAR(100) NOT NULL,
    password VARCHAR(255) NOT NULL,
    email VARCHAR(254) NOT NULL,
    type TINYINT NOT NULL,
    organizationID INT UNSIGNED NULL,
    accepted TINYINT(1) NOT NULL DEFAULT 0,
    INDEX user_email_idx (email),
    INDEX user_organization_idx (organizationID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE votingballot (
    votingBallotID INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    organizationID INT UNSIGNED NOT NULL,
    votingBallotName VARCHAR(255) NOT NULL,
    votingBallotDescription TEXT NOT NULL,
    startDate DATE NOT NULL,
    startTime TIME NOT NULL,
    endDate DATE NOT NULL,
    endTime TIME NOT NULL,
    image TEXT NOT NULL,
    noOfOptions INT UNSIGNED NOT NULL,
    publicKey VARCHAR(255) NOT NULL,
    INDEX ballot_organization_idx (organizationID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE votingoption (
    votingoptionID INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    votingBallotID INT UNSIGNED NOT NULL,
    votingoptionName VARCHAR(255) NOT NULL,
    INDEX option_ballot_idx (votingBallotID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE voters (
    voterID INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    votingBallotID INT UNSIGNED NOT NULL,
    votingoptionID INT UNSIGNED NULL,
    privateKey VARCHAR(255) NULL,
    UNIQUE KEY voter_ballot_unique (username, votingBallotID),
    INDEX voter_ballot_option_idx (votingBallotID, votingoptionID)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE forgetpassword (
    email VARCHAR(254) NOT NULL PRIMARY KEY,
    randomCode VARCHAR(255) NOT NULL,
    addedTime DATETIME NOT NULL,
    expirationTime DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE api_token (
    tokenHash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
    username VARCHAR(100) NOT NULL,
    createdAt DATETIME NOT NULL,
    expiresAt DATETIME NOT NULL,
    revokedAt DATETIME NULL,
    INDEX api_token_expires_idx (expiresAt),
    INDEX api_token_username_idx (username)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
