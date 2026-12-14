/*
============================================================
Esports Tournament Management System
SQL Server - Complete DDL and DML Script
============================================================
*/

------------------------------------------------------------
-- DATABASE SETUP
------------------------------------------------------------
USE master;
GO

IF DB_ID('EsportsTournamentDB_Reviewed') IS NOT NULL
BEGIN
    ALTER DATABASE EsportsTournamentDB_Reviewed
    SET SINGLE_USER WITH ROLLBACK IMMEDIATE;

    DROP DATABASE EsportsTournamentDB_Reviewed;
END
GO

CREATE DATABASE EsportsTournamentDB_Reviewed;
GO

USE EsportsTournamentDB_Reviewed;
GO
------------------------------------------------------------
-- PART 1: DDL - DATA DEFINITION LANGUAGE
-- Create the main tables
------------------------------------------------------------

-- 1. GAME: Stores the video games used in tournaments.
CREATE TABLE GAME
(
    Game_ID INT PRIMARY KEY IDENTITY(1,1),
    Title NVARCHAR(100) NOT NULL,
    Genre NVARCHAR(50) NOT NULL,
    Publisher NVARCHAR(100) NOT NULL
);

-- 2. TEAM: Stores esports teams.
CREATE TABLE TEAM
(
    Team_ID INT PRIMARY KEY IDENTITY(1,1),
    Name VARCHAR(100) NOT NULL,
    Country VARCHAR(50) NOT NULL,
    Founded_Date DATE NOT NULL
); 

-- 3. REFEREE: Stores tournament referees.
CREATE TABLE REFEREE
(
    Referee_ID INT PRIMARY KEY IDENTITY(1,1),
    Full_Name NVARCHAR(100) NOT NULL,
    License_Level NVARCHAR(50) CHECK (License_Level IN ('Local', 'National', 'International')) NOT NULL,
    Country NVARCHAR(50) NOT NULL
);

-- 4. SPONSOR: Stores companies sponsoring tournaments.
CREATE TABLE SPONSOR
(
    Sponsor_ID INT PRIMARY KEY IDENTITY(1,1),
    Name NVARCHAR(100) NOT NULL,
    Industry NVARCHAR(100) NOT NULL,
    Sponsor_Type NVARCHAR(50) CHECK (Sponsor_Type IN ('Gold', 'Silver', 'Bronze')) NOT NULL
    
);


-- 5. PLAYER: Each player belongs to one team. Age is derived from Birth_Date in queries; it is not stored.
CREATE TABLE PLAYER
(
    Player_ID INT PRIMARY KEY IDENTITY(1,1),
    First_Name NVARCHAR(50) NOT NULL,
    Last_Name NVARCHAR(50) NOT NULL,
    Nickname NVARCHAR(50) NOT NULL,
    Email NVARCHAR(100) NOT NULL UNIQUE,
    Birth_Date DATE NOT NULL,
    Salary DECIMAL(10,2) NOT NULL CHECK (Salary > 0),
    Team_ID INT NOT NULL,

    CONSTRAINT player_team_fk FOREIGN KEY (Team_ID)
        REFERENCES TEAM(Team_ID)
);


-- 6. TOURNAMENT: Each tournament is dedicated to one game. Status values are a snapshot for the demo date.
CREATE TABLE TOURNAMENT
(
    Tournament_ID INT PRIMARY KEY IDENTITY(1,1),
    Name NVARCHAR(100) NOT NULL,
    Start_Date DATE NOT NULL,
    End_Date DATE NOT NULL,
    Location NVARCHAR(100) NOT NULL,
    Registration_Fee DECIMAL(10,2) NOT NULL CHECK (Registration_Fee >= 0),
    Status NVARCHAR(20) NOT NULL DEFAULT 'Upcoming',
    Game_ID INT NOT NULL,

    CONSTRAINT tournament_game_fk FOREIGN KEY (Game_ID)
        REFERENCES GAME(Game_ID),

    CONSTRAINT tournament_status_ck
        CHECK (Status IN ('Upcoming', 'Ongoing', 'Finished')),

     CONSTRAINT tournament_dates_ck
        CHECK (End_Date >= Start_Date)

);


-- 7. MATCHES: Stores matches held in tournaments. Format stores the best-of number (1, 3, or 5).
CREATE TABLE MATCHES
(
    Match_ID INT PRIMARY KEY IDENTITY(1,1),
    Match_Date DATE NOT NULL,
    Stage NVARCHAR(50) NOT NULL,
    Format INT NOT NULL CHECK (Format IN (1, 3, 5)),
    Tournament_ID INT NOT NULL,
    Referee_ID INT NOT NULL,

    CONSTRAINT match_tournament_fk FOREIGN KEY (Tournament_ID)
        REFERENCES TOURNAMENT(Tournament_ID),

    CONSTRAINT match_referee_fk FOREIGN KEY (Referee_ID)
        REFERENCES REFEREE(Referee_ID),

    CONSTRAINT match_stage_ck
        CHECK (Stage IN ('Group Stage', 'Quarter Final', 'Semi Final', 'Final'))
);


-- 8. PRIZE: Composite primary key (Tournament_ID, Placement).
CREATE TABLE PRIZE
(
    Tournament_ID INT NOT NULL,
    Placement INT NOT NULL CHECK (Placement IN (1, 2, 3)),
    Amount DECIMAL(10,2) NOT NULL CHECK (Amount > 0),


    PRIMARY KEY (Tournament_ID, Placement),

    CONSTRAINT prize_tournament_fk FOREIGN KEY (Tournament_ID)
        REFERENCES TOURNAMENT(Tournament_ID)
        ON DELETE CASCADE

);


-- 9. REGISTRATION: Connects teams with tournaments.
-- Composite primary key (Team_ID, Tournament_ID).
CREATE TABLE REGISTRATION
(
    Team_ID INT NOT NULL,
    Tournament_ID INT NOT NULL,
    Registration_Date DATE NOT NULL DEFAULT GETDATE(),
    Status NVARCHAR(30) NOT NULL,

    PRIMARY KEY (Team_ID, Tournament_ID),

    CONSTRAINT registration_team_fk FOREIGN KEY (Team_ID)
        REFERENCES TEAM(Team_ID),

    CONSTRAINT registration_tournament_fk FOREIGN KEY (Tournament_ID)
        REFERENCES TOURNAMENT(Tournament_ID),

    CONSTRAINT registration_status_ck
        CHECK (Status IN ('Approved', 'Pending', 'Rejected'))
);


-- 10. MATCH_TEAM: Connects teams with matches.
-- Composite primary key (Match_ID, Team_ID).
CREATE TABLE MATCH_TEAM
(
    Match_ID INT NOT NULL,
    Team_ID INT NOT NULL,
    Score INT NOT NULL CHECK (Score >= 0),
    Is_Winner BIT NOT NULL,

    PRIMARY KEY (Match_ID, Team_ID),

    CONSTRAINT match_team_match_fk FOREIGN KEY (Match_ID)
        REFERENCES MATCHES(Match_ID),

    CONSTRAINT match_team_team_fk FOREIGN KEY (Team_ID)
        REFERENCES TEAM(Team_ID)


);


-- 11. PLAYER_STATS: Stores each player's statistics in a match.
-- Composite primary key (Player_ID, Match_ID).
CREATE TABLE PLAYER_STATS
(
    Player_ID INT NOT NULL,
    Match_ID INT NOT NULL,
    Points_Scored INT NOT NULL CHECK (Points_Scored >= 0),
    Assists INT NOT NULL CHECK (Assists >= 0),
    Rating DECIMAL(4,2) NOT NULL CHECK (Rating BETWEEN 0 AND 10),

    PRIMARY KEY (Player_ID, Match_ID),

    CONSTRAINT player_stats_player_fk FOREIGN KEY (Player_ID)
        REFERENCES PLAYER(Player_ID),

    CONSTRAINT player_stats_match_fk FOREIGN KEY (Match_ID)
        REFERENCES MATCHES(Match_ID)
    
);


-- 12. SPONSORSHIP: Connects sponsors with tournaments.
-- Composite primary key (Sponsor_ID, Tournament_ID).
CREATE TABLE SPONSORSHIP
(
    Sponsor_ID INT NOT NULL,
    Tournament_ID INT NOT NULL,
    Amount DECIMAL(10,2) NOT NULL CHECK (Amount > 0),

    PRIMARY KEY (Sponsor_ID, Tournament_ID),

    CONSTRAINT sponsorship_sponsor_fk FOREIGN KEY (Sponsor_ID)
        REFERENCES SPONSOR(Sponsor_ID),

    CONSTRAINT sponsorship_tournament_fk FOREIGN KEY (Tournament_ID)
        REFERENCES TOURNAMENT(Tournament_ID)
  
);


------------------------------------------------------------
-- PART 2: DDL - ALTER TABLE
------------------------------------------------------------
ALTER TABLE TEAM
ALTER COLUMN Name NVARCHAR(100) NOT NULL;

ALTER TABLE TEAM
ALTER COLUMN Country NVARCHAR(50) NOT NULL;

ALTER TABLE TEAM
ADD CONSTRAINT team_name_uq UNIQUE (Name);

------------------------------------------------------------
-- Relational Schema (12 tables).
------------------------------------------------------------

------------------------------------------------------------
-- PART 3: DML - DATA INSERTION
-- Insert parent tables first, then dependent tables.
-- The IDENTITY values are generated in insertion order.
------------------------------------------------------------

-- GAME: 5 records.
INSERT INTO GAME (Title, Genre, Publisher)
VALUES
('Valorant', 'FPS', 'Riot Games'),
('FIFA 26', 'Sports', 'EA Sports'),
('PUBG Mobile', 'Battle Royale', 'Tencent'),
('League of Legends', 'MOBA', 'Riot Games'),
('Counter Strike 2', 'FPS', 'Valve');


-- TEAM: 6 records.
INSERT INTO TEAM (Name, Country, Founded_Date)
VALUES
('Falcons', 'Saudi Arabia', '2017-01-01'),
('NAVI', 'Ukraine', '2009-12-17'),
('Vitality', 'France', '2013-08-05'),
('Team Liquid', 'Netherlands', '2000-01-01'),
('G2 Esports', 'Germany', '2013-02-24'),
('FURIA', 'Brazil', '2017-08-01');


-- REFEREE: 5 records.
INSERT INTO REFEREE (Full_Name, License_Level, Country)
VALUES
('Ahmed Hassan', 'International', 'Egypt'),
('John Smith', 'National', 'USA'),
('Michael Brown', 'International', 'UK'),
('David Wilson', 'Local', 'Germany'),
('James Miller', 'International', 'France');


-- SPONSOR: 5 records.
INSERT INTO SPONSOR (Name, Industry, Sponsor_Type)
VALUES
('Red Bull', 'Beverages', 'Gold'),
('Intel', 'Technology', 'Silver'),
('Logitech', 'Gaming Equipment', 'Bronze'),
('Samsung', 'Electronics', 'Gold'),
('NVIDIA', 'Technology', 'Silver');

-- PLAYER: 18 records.
-- Team_ID values refer to the six teams inserted above.
INSERT INTO PLAYER
(First_Name, Last_Name, Nickname, Email, Birth_Date, Salary, Team_ID)
VALUES
('Omar', 'Ali', 'Shadow', 'shadow@email.com', '2002-05-10', 5000, 1),
('Adam', 'Khaled', 'Ace', 'ace@email.com', '2001-08-15', 4500, 1),
('James', 'Wilson', 'Joker', 'joker@email.com', '2003-02-20', 4000, 2),
('Daniel', 'Lee', 'Dragon', 'dragon@email.com', '2002-11-12', 4200, 2),
('Lucas', 'Martin', 'Wolf', 'wolf@email.com', '2001-04-18', 4800, 3),
('Noah', 'Smith', 'Ghost', 'ghost@email.com', '2003-09-25', 3900, 3),
('Leo', 'Brown', 'Phoenix', 'phoenix@email.com', '2002-06-14', 4600, 4),
('Ryan', 'Davis', 'Rex', 'rex@email.com', '2001-03-22', 4300, 4),
('Ethan', 'Taylor', 'Storm', 'storm@email.com', '2003-12-05', 4100, 5),
('Jack', 'Moore', 'Blaze', 'blaze@email.com', '2002-07-19', 4400, 6),
('Rami', 'Nasser', 'R4VEN', 'rami.nasser01@mail.com', '2004-05-12', 2500, 1),
('Tarek', 'Adel', 'NOVA7', 'tarek.adel02@mail.com', '2003-08-20', 2800, 2),
('Sami', 'Fares', 'K1NG', 'sami.fares03@mail.com', '2005-01-15', 2200, 3),
('Hassan', 'Younis', 'FROST', 'hassan.younis04@mail.com', '2004-11-03', 2600, 4),
('Malik', 'Sherif', 'ORBIT', 'malik.sherif05@mail.com', '2003-03-25', 3000, 5),
('Basil', 'Hany', 'ECHO', 'basil.hany06@mail.com', '2005-07-09', 2300, 5),
('Nader', 'Ashraf', 'TITAN', 'nader.ashraf07@mail.com', '2004-09-17', 2700, 6),
('Amr', 'Sameh', 'ZEROX', 'amr.sameh08@mail.com', '2003-12-01', 2900, 6);


-- TOURNAMENT: 6 records.
-- Status values are a snapshot for the reference date 2026-12-19
INSERT INTO TOURNAMENT
(Name, Start_Date, End_Date, Location, Registration_Fee, Status, Game_ID)
VALUES
('World Valorant Championship', '2026-11-10', '2026-11-20', 'Egypt', 500, 'Finished', 1),
('FIFA Champions Cup', '2026-11-15', '2026-11-25', 'UAE', 300, 'Finished', 2),
('PUBG Global Tournament', '2026-11-28', '2026-12-10', 'Saudi Arabia', 400, 'Finished', 3),
('League Masters', '2026-12-01', '2026-12-15', 'France', 350, 'Finished', 4),
('CS2 World Series', '2026-12-02', '2026-12-20', 'Germany', 450, 'Ongoing', 5),
('Valorant Winter Cup', '2026-12-20', '2027-01-05', 'Egypt', 400, 'Upcoming', 1);

-- MATCHES: 19 records. Every tournament has Group Stage matches; finished tournaments also have a Final.
-- Group Stage = Best of 3, Final = Best of 5. Match_ID follows insertion order (tournament, then date).
INSERT INTO MATCHES
(Match_Date, Stage, Format, Tournament_ID, Referee_ID)
VALUES
('2026-11-11', 'Group Stage', 3, 1, 1),
('2026-11-12', 'Group Stage', 3, 1, 2),
('2026-11-14', 'Group Stage', 3, 1, 3),
('2026-11-19', 'Final', 5, 1, 1),
('2026-11-16', 'Group Stage', 3, 2, 3),
('2026-11-18', 'Group Stage', 3, 2, 4),
('2026-11-20', 'Group Stage', 3, 2, 5),
('2026-11-24', 'Final', 5, 2, 3),
('2026-11-29', 'Group Stage', 3, 3, 1),
('2026-12-01', 'Group Stage', 3, 3, 5),
('2026-12-03', 'Group Stage', 3, 3, 4),
('2026-12-09', 'Final', 5, 3, 1),
('2026-12-03', 'Group Stage', 3, 4, 2),
('2026-12-05', 'Group Stage', 3, 4, 3),
('2026-12-08', 'Group Stage', 3, 4, 5),
('2026-12-13', 'Final', 5, 4, 2),
('2026-12-04', 'Group Stage', 3, 5, 4),
('2026-12-06', 'Group Stage', 3, 5, 5),
('2026-12-12', 'Group Stage', 3, 5, 4);


------------------------------------------------------------
-- DML: INSERT INTO RELATIONSHIP TABLES
------------------------------------------------------------

-- SPONSORSHIP: 19 records (3 or 4 sponsors for every tournament, so sponsorship can cover the prize pool).
INSERT INTO SPONSORSHIP (Sponsor_ID, Tournament_ID, Amount)
VALUES
(1, 1, 50000),
(2, 1, 30000),
(4, 1, 60000),
(5, 1, 45000),
(3, 2, 25000),
(1, 2, 70000),
(4, 2, 50000),
(4, 3, 40000),
(1, 3, 70000),
(2, 3, 50000),
(5, 4, 35000),
(4, 4, 45000),
(2, 4, 45000),
(1, 5, 45000),
(5, 5, 90000),
(4, 5, 80000),
(2, 6, 50000),
(5, 6, 40000),
(3, 6, 20000);


-- REGISTRATION: Teams registered in tournaments.
-- Team_ID and Tournament_ID pairs must be unique.
INSERT INTO REGISTRATION (Team_ID, Tournament_ID, Registration_Date, Status)
VALUES
(1, 1, '2026-10-20', 'Approved'),
(2, 1, '2026-10-21', 'Approved'),
(3, 1, '2026-10-22', 'Approved'),
(4, 2, '2026-10-25', 'Approved'),
(5, 2, '2026-10-26', 'Approved'),
(6, 3, '2026-11-15', 'Approved'),
(1, 3, '2026-11-16', 'Approved'),
(2, 4, '2026-11-20', 'Approved'),
(3, 4, '2026-11-21', 'Approved'),
(3, 5, '2026-11-22', 'Approved'),
(3, 3, '2026-11-17', 'Approved'),
(6, 5, '2026-11-23', 'Approved'),
(1, 5, '2026-11-24', 'Approved'),
(6, 2, '2026-10-27', 'Approved'),
(4, 3, '2026-11-18', 'Approved'),
(5, 4, '2026-11-22', 'Approved'),
(1, 6, '2026-12-01', 'Approved'),
(2, 6, '2026-12-02', 'Approved'),
(3, 6, '2026-12-03', 'Approved');

-- Tournament 6: uses the DEFAULT Registration_Date
INSERT INTO REGISTRATION (Team_ID, Tournament_ID, Status)
VALUES
(4, 6, 'Pending'),
(5, 6, 'Rejected');


-- MATCH_TEAM: 2 teams are recorded for each of the 19 matches (one winner per match).
INSERT INTO MATCH_TEAM (Match_ID, Team_ID, Score, Is_Winner)
VALUES
(1, 1, 2, 1),
(1, 2, 1, 0),
(2, 1, 2, 1),
(2, 3, 0, 0),
(3, 2, 2, 1),
(3, 3, 0, 0),
(4, 1, 3, 1),
(4, 2, 1, 0),
(5, 4, 2, 1),
(5, 5, 1, 0),
(6, 4, 2, 1),
(6, 6, 0, 0),
(7, 5, 2, 1),
(7, 6, 1, 0),
(8, 4, 3, 1),
(8, 5, 1, 0),
(9, 6, 2, 1),
(9, 1, 0, 0),
(10, 1, 2, 1),
(10, 4, 1, 0),
(11, 6, 2, 1),
(11, 4, 0, 0),
(12, 6, 3, 1),
(12, 1, 1, 0),
(13, 2, 2, 1),
(13, 3, 1, 0),
(14, 2, 2, 1),
(14, 5, 1, 0),
(15, 3, 2, 1),
(15, 5, 1, 0),
(16, 3, 3, 1),
(16, 2, 2, 0),
(17, 3, 2, 1),
(17, 6, 0, 0),
(18, 3, 2, 1),
(18, 1, 1, 0),
(19, 1, 2, 1),
(19, 6, 1, 0);


-- PLAYER_STATS: 114 records (all 3 players of both teams in each of the 19 matches).
INSERT INTO PLAYER_STATS
(Player_ID, Match_ID, Points_Scored, Assists, Rating)
VALUES
(1, 1, 25, 8, 9.50),
(2, 1, 14, 5, 8.45),
(11, 1, 21, 8, 9.06),
(3, 1, 18, 5, 8.20),
(4, 1, 14, 4, 8.72),
(12, 1, 22, 7, 7.92),
(1, 2, 22, 7, 9.03),
(2, 2, 30, 10, 9.80),
(11, 2, 25, 9, 8.43),
(5, 2, 22, 7, 9.00),
(6, 2, 25, 7, 7.95),
(13, 2, 13, 7, 7.34),
(3, 3, 17, 9, 7.77),
(4, 3, 13, 9, 9.11),
(12, 3, 20, 8, 8.13),
(5, 3, 19, 5, 7.79),
(6, 3, 27, 5, 8.57),
(13, 3, 24, 7, 8.28),
(1, 4, 24, 5, 7.75),
(2, 4, 21, 5, 8.09),
(11, 4, 15, 8, 8.80),
(3, 4, 22, 5, 7.24),
(4, 4, 24, 5, 7.82),
(12, 4, 19, 3, 7.88),
(7, 5, 28, 9, 9.40),
(8, 5, 22, 7, 8.45),
(14, 5, 14, 6, 8.46),
(9, 5, 20, 6, 8.50),
(15, 5, 25, 9, 8.22),
(16, 5, 20, 6, 8.76),
(7, 6, 17, 9, 8.31),
(8, 6, 27, 6, 8.47),
(14, 6, 25, 3, 8.58),
(10, 6, 25, 4, 8.59),
(17, 6, 24, 7, 8.71),
(18, 6, 14, 8, 8.26),
(9, 7, 20, 4, 8.42),
(15, 7, 16, 9, 9.11),
(16, 7, 23, 8, 8.38),
(10, 7, 20, 8, 8.78),
(17, 7, 21, 5, 8.15),
(18, 7, 23, 5, 8.13),
(7, 8, 23, 7, 8.79),
(8, 8, 24, 8, 9.10),
(14, 8, 25, 6, 8.34),
(9, 8, 19, 6, 8.30),
(15, 8, 17, 9, 7.66),
(16, 8, 13, 4, 8.31),
(10, 9, 26, 9, 9.60),
(17, 9, 22, 6, 8.97),
(18, 9, 27, 6, 8.21),
(1, 9, 18, 5, 8.00),
(2, 9, 16, 5, 8.38),
(11, 9, 20, 7, 8.50),
(1, 10, 20, 9, 8.34),
(2, 10, 16, 4, 7.60),
(11, 10, 23, 3, 9.01),
(7, 10, 18, 6, 8.76),
(8, 10, 14, 6, 8.37),
(14, 10, 25, 7, 7.64),
(10, 11, 27, 4, 9.24),
(17, 11, 26, 8, 8.41),
(18, 11, 14, 8, 8.05),
(7, 11, 20, 5, 7.36),
(8, 11, 24, 9, 7.90),
(14, 11, 20, 3, 7.36),
(10, 12, 25, 5, 8.15),
(17, 12, 16, 4, 9.00),
(18, 12, 14, 5, 8.41),
(1, 12, 21, 7, 7.60),
(2, 12, 21, 8, 8.32),
(11, 12, 13, 9, 7.68),
(3, 13, 29, 10, 9.70),
(4, 13, 20, 7, 8.53),
(12, 13, 26, 3, 8.64),
(5, 13, 21, 6, 8.60),
(6, 13, 16, 4, 7.41),
(13, 13, 13, 9, 8.13),
(3, 14, 17, 8, 8.89),
(4, 14, 25, 8, 9.20),
(12, 14, 18, 4, 7.61),
(9, 14, 23, 7, 8.18),
(15, 14, 27, 9, 8.04),
(16, 14, 24, 4, 8.13),
(5, 15, 26, 6, 7.89),
(6, 15, 26, 4, 8.46),
(13, 15, 26, 6, 7.91),
(9, 15, 18, 3, 7.35),
(15, 15, 25, 5, 8.11),
(16, 15, 16, 4, 7.53),
(5, 16, 14, 9, 7.94),
(6, 16, 21, 6, 8.61),
(13, 16, 21, 3, 7.77),
(3, 16, 25, 8, 8.46),
(4, 16, 24, 5, 8.64),
(12, 16, 14, 7, 7.98),
(5, 17, 23, 7, 8.90),
(6, 17, 20, 7, 7.82),
(13, 17, 22, 8, 8.46),
(10, 17, 17, 4, 7.80),
(17, 17, 14, 6, 8.34),
(18, 17, 27, 4, 8.53),
(5, 18, 27, 7, 8.12),
(6, 18, 27, 9, 9.50),
(13, 18, 19, 6, 8.97),
(1, 18, 19, 6, 8.30),
(2, 18, 21, 9, 7.53),
(11, 18, 13, 3, 7.86),
(1, 19, 14, 9, 8.93),
(2, 19, 14, 5, 8.36),
(11, 19, 25, 7, 9.26),
(10, 19, 18, 7, 7.30),
(17, 19, 26, 9, 8.86),
(18, 19, 25, 7, 8.81);


-- PRIZE: Three placements for each tournament.
INSERT INTO PRIZE (Tournament_ID, Placement, Amount)
VALUES
(1, 1, 100000),
(1, 2, 50000),
(1, 3, 25000),
(2, 1, 80000),
(2, 2, 40000),
(2, 3, 20000),
(3, 1, 90000),
(3, 2, 45000),
(3, 3, 22000),
(4, 1, 70000),
(4, 2, 35000),
(4, 3, 15000),
(5, 1, 120000),
(5, 2, 60000),
(5, 3, 30000),
(6, 1, 60000),
(6, 2, 30000),
(6, 3, 15000);


------------------------------------------------------------
-- PART 4: DML - UPDATE
-- Update a player's salary using a WHERE condition.
------------------------------------------------------------

UPDATE PLAYER
SET Salary = 5500
WHERE Player_ID = 1;


-- Status values above represent the project demo/reference date: 2026-12-19.
-- Tournaments 1-4 are Finished; tournament 5 is Ongoing; tournament 6 is Upcoming.

------------------------------------------------------------
-- PART 5: DML - DELETE
-- Delete one registration using WHERE conditions.
------------------------------------------------------------

DELETE FROM REGISTRATION
WHERE Team_ID = 3
  AND Tournament_ID = 3;


------------------------------------------------------------
-- PART 6: OPTIONAL VERIFICATION
-- Run SELECT statements to check inserted data.
------------------------------------------------------------

SELECT * FROM GAME;
SELECT * FROM TEAM;
SELECT * FROM REFEREE;
SELECT * FROM SPONSOR;
SELECT * FROM PLAYER;
SELECT * FROM TOURNAMENT;
SELECT * FROM MATCHES;
SELECT * FROM PRIZE;
SELECT * FROM REGISTRATION;
SELECT * FROM MATCH_TEAM;
SELECT * FROM PLAYER_STATS;
SELECT * FROM SPONSORSHIP;


------------------------------------------------------------
-- PART 7: QUERIES - DATA ANALYSIS
-- Run after PART 1-5 (tables + data). Queries are grouped by the
-- question they answer, not only by SQL feature.
------------------------------------------------------------
USE EsportsTournamentDB_Reviewed;
GO

/* ==========================================================
   SECTION 1: GET TO KNOW THE DATA
   ========================================================== */

-- Query 1: How big is each table? (quick health check of the whole database)
-- Features: COUNT, UNION ALL
SELECT 'GAME' AS Table_Name, COUNT(*) AS Row_Count FROM GAME
UNION ALL SELECT 'TEAM', COUNT(*) FROM TEAM
UNION ALL SELECT 'REFEREE', COUNT(*) FROM REFEREE
UNION ALL SELECT 'SPONSOR', COUNT(*) FROM SPONSOR
UNION ALL SELECT 'PLAYER', COUNT(*) FROM PLAYER
UNION ALL SELECT 'TOURNAMENT', COUNT(*) FROM TOURNAMENT
UNION ALL SELECT 'MATCHES', COUNT(*) FROM MATCHES
UNION ALL SELECT 'PRIZE', COUNT(*) FROM PRIZE
UNION ALL SELECT 'REGISTRATION', COUNT(*) FROM REGISTRATION
UNION ALL SELECT 'MATCH_TEAM', COUNT(*) FROM MATCH_TEAM
UNION ALL SELECT 'PLAYER_STATS', COUNT(*) FROM PLAYER_STATS
UNION ALL SELECT 'SPONSORSHIP', COUNT(*) FROM SPONSORSHIP;


-- Query 2: Overview of all tournaments with their game and duration.
-- Duration_Days is a DERIVED attribute (End_Date - Start_Date), so it is calculated here, not stored.
-- Features: INNER JOIN, DATEDIFF, ORDER BY
SELECT t.Tournament_ID,
       t.Name AS Tournament,
       g.Title AS Game,
       t.Location,
       t.Status,
       t.Start_Date,
       t.End_Date,
       DATEDIFF(DAY, t.Start_Date, t.End_Date) AS Duration_Days,
       t.Registration_Fee
FROM TOURNAMENT t
INNER JOIN GAME g ON t.Game_ID = g.Game_ID
ORDER BY t.Start_Date;


-- Query 3: How are the matches spread across the stages of the tournaments?
-- Features: GROUP BY, COUNT, MIN, MAX
SELECT Stage,
       COUNT(*) AS Matches_Count,
       MIN(Match_Date) AS First_Match,
       MAX(Match_Date) AS Last_Match
FROM MATCHES
GROUP BY Stage
ORDER BY CASE Stage WHEN 'Group Stage' THEN 1
                    WHEN 'Quarter Final' THEN 2
                    WHEN 'Semi Final' THEN 3
                    ELSE 4 END;


-- Query 4: Which stage / format combinations exist? (e.g. are finals played as Best of 5?)
-- Features: DISTINCT, ORDER BY
SELECT DISTINCT Stage, Format
FROM MATCHES
ORDER BY Stage, Format;


-- Query 5: Important matches in November 2026: Best-of-5 matches or Finals.
-- Features: WHERE, AND / OR, BETWEEN, INNER JOIN
SELECT m.Match_ID,
       m.Match_Date,
       m.Stage,
       m.Format,
       t.Name AS Tournament
FROM MATCHES m
INNER JOIN TOURNAMENT t ON m.Tournament_ID = t.Tournament_ID
WHERE (m.Format = 5 OR m.Stage = 'Final')
  AND m.Match_Date BETWEEN '2026-11-01' AND '2026-11-30'
ORDER BY m.Match_Date;


-- Query 6: Tournaments whose name contains "Cup" or "Championship" and that are hosted in Egypt or UAE.
-- Features: LIKE, IN, AND / OR
SELECT Tournament_ID, Name, Location, Status, Registration_Fee
FROM TOURNAMENT
WHERE (Name LIKE '%Cup%' OR Name LIKE '%Championship%')
  AND Location IN ('Egypt', 'UAE');


/* ==========================================================
   SECTION 2: PLAYERS
   ========================================================== */

-- Query 7: The 5 youngest players with their calculated age.
-- Age is a DERIVED attribute (calculated from Birth_Date, not stored).
-- The CASE subtracts 1 if the birthday has not happened yet this year.
-- Features: TOP, ORDER BY, DATEDIFF / DATEADD, string concatenation
SELECT TOP 5
       Nickname,
       First_Name + ' ' + Last_Name AS Full_Name,
       Birth_Date,
       DATEDIFF(YEAR, Birth_Date, GETDATE())
         - CASE WHEN DATEADD(YEAR, DATEDIFF(YEAR, Birth_Date, GETDATE()), Birth_Date) > CAST(GETDATE() AS DATE)
                THEN 1 ELSE 0 END AS Age,
       Salary
FROM PLAYER
ORDER BY Birth_Date DESC;


-- Query 8: How are salaries distributed? Players grouped into salary bands.
-- Features: CASE, GROUP BY on a derived column (subquery in FROM), COUNT, AVG
SELECT Salary_Band,
       COUNT(*) AS Players_Count,
       CAST(AVG(Salary) AS DECIMAL(10,2)) AS Avg_Salary
FROM (
        SELECT Salary,
               CASE WHEN Salary >= 4500 THEN 'High (4500+)'
                    WHEN Salary >= 3000 THEN 'Medium (3000-4499)'
                    ELSE 'Low (below 3000)'
               END AS Salary_Band
        FROM PLAYER
     ) AS Banded
GROUP BY Salary_Band
ORDER BY MIN(Salary) DESC;


-- Query 9: Top 5 players by average match rating (with matches played and total points).
-- Features: INNER JOIN (3 tables), AVG, SUM, COUNT, GROUP BY, TOP, ORDER BY
SELECT TOP 5
       pl.Nickname,
       tm.Name AS Team,
       COUNT(*) AS Matches_Played,
       CAST(AVG(ps.Rating) AS DECIMAL(4,2)) AS Avg_Rating,
       SUM(ps.Points_Scored) AS Total_Points,
       SUM(ps.Assists) AS Total_Assists
FROM PLAYER pl
INNER JOIN PLAYER_STATS ps ON pl.Player_ID = ps.Player_ID
INNER JOIN TEAM tm ON pl.Team_ID = tm.Team_ID
GROUP BY pl.Player_ID, pl.Nickname, tm.Name
ORDER BY Avg_Rating DESC, Total_Points DESC;


-- Query 10: The best single performance ever recorded (highest rating in one match).
-- Features: Subquery with MAX, INNER JOIN
SELECT pl.Nickname,
       tm.Name AS Team,
       ps.Match_ID,
       ps.Points_Scored,
       ps.Assists,
       ps.Rating
FROM PLAYER_STATS ps
INNER JOIN PLAYER pl ON ps.Player_ID = pl.Player_ID
INNER JOIN TEAM tm ON pl.Team_ID = tm.Team_ID
WHERE ps.Rating = (SELECT MAX(Rating) FROM PLAYER_STATS);


-- Query 11: The highest-paid player of each team.
-- Features: Correlated subquery, MAX
SELECT tm.Name AS Team,
       pl.Nickname,
       pl.Salary
FROM PLAYER pl
INNER JOIN TEAM tm ON pl.Team_ID = tm.Team_ID
WHERE pl.Salary = (SELECT MAX(p2.Salary)
                   FROM PLAYER p2
                   WHERE p2.Team_ID = pl.Team_ID)
ORDER BY pl.Salary DESC;


-- Query 12: Players whose team has never won a Final (never been a champion).
-- Features: LEFT JOIN + IS NULL (finds rows with no match in the other table)
SELECT pl.Player_ID,
       pl.Nickname,
       tm.Name AS Team,
       pl.Salary
FROM PLAYER pl
INNER JOIN TEAM tm ON pl.Team_ID = tm.Team_ID
LEFT JOIN (SELECT DISTINCT mt.Team_ID
           FROM MATCH_TEAM mt
           INNER JOIN MATCHES m ON mt.Match_ID = m.Match_ID
           WHERE m.Stage = 'Final'
             AND mt.Is_Winner = 1) champs ON pl.Team_ID = champs.Team_ID
WHERE champs.Team_ID IS NULL
ORDER BY tm.Name, pl.Nickname;


-- Query 13: Team payroll: teams whose total player salaries exceed 10,000.
-- Features: GROUP BY, SUM, AVG, COUNT, HAVING
SELECT tm.Name AS Team,
       COUNT(*) AS Players_Count,
       SUM(pl.Salary) AS Total_Payroll,
       CAST(AVG(pl.Salary) AS DECIMAL(10,2)) AS Avg_Salary
FROM TEAM tm
INNER JOIN PLAYER pl ON tm.Team_ID = pl.Team_ID
GROUP BY tm.Team_ID, tm.Name
HAVING SUM(pl.Salary) > 10000
ORDER BY Total_Payroll DESC;


/* ==========================================================
   SECTION 3: TEAMS AND MATCH RESULTS
   ========================================================== */

-- Query 14: Team standings: matches played, wins, losses, win rate and total score.
-- Is_Winner is a BIT column, so it is converted to INT before it is summed.
-- Features: INNER JOIN, SUM, COUNT, GROUP BY, ORDER BY
SELECT tm.Name AS Team,
       COUNT(*) AS Matches_Played,
       SUM(CAST(mt.Is_Winner AS INT)) AS Wins,
       COUNT(*) - SUM(CAST(mt.Is_Winner AS INT)) AS Losses,
       CAST(100.0 * SUM(CAST(mt.Is_Winner AS INT)) / COUNT(*) AS DECIMAL(5,2)) AS Win_Rate_Percent,
       SUM(mt.Score) AS Total_Score
FROM TEAM tm
INNER JOIN MATCH_TEAM mt ON tm.Team_ID = mt.Team_ID
GROUP BY tm.Team_ID, tm.Name
ORDER BY Wins DESC, Total_Score DESC;


-- Query 15: Which teams are the most active? (teams with 3 or more APPROVED tournament registrations)
-- Features: INNER JOIN, WHERE, COUNT, GROUP BY, HAVING
SELECT tm.Name AS Team,
       tm.Country,
       COUNT(*) AS Tournaments_Registered
FROM TEAM tm
INNER JOIN REGISTRATION r ON tm.Team_ID = r.Team_ID
WHERE r.Status = 'Approved'
GROUP BY tm.Team_ID, tm.Name, tm.Country
HAVING COUNT(*) >= 3
ORDER BY Tournaments_Registered DESC, tm.Name;


-- Query 16: Tournament champions: the winner of each Final, and the first-place prize they receive.
-- Features: INNER JOIN (5 tables), WHERE on stage and winner flag
SELECT t.Name AS Tournament,
       g.Title AS Game,
       champ.Name AS Champion,
       p.Amount AS First_Place_Prize
FROM TOURNAMENT t
INNER JOIN GAME g ON t.Game_ID = g.Game_ID
INNER JOIN MATCHES m ON t.Tournament_ID = m.Tournament_ID AND m.Stage = 'Final'
INNER JOIN MATCH_TEAM mt ON m.Match_ID = mt.Match_ID AND mt.Is_Winner = 1
INNER JOIN TEAM champ ON mt.Team_ID = champ.Team_ID
INNER JOIN PRIZE p ON t.Tournament_ID = p.Tournament_ID AND p.Placement = 1;


-- Query 17: Closest matches: matches decided by only 1 point/map.
-- The score difference is the highest score minus the lowest score of the 2 teams in the match.
-- Features: GROUP BY, MAX - MIN, HAVING
SELECT m.Match_ID,
       m.Match_Date,
       m.Stage,
       t.Name AS Tournament,
       MAX(mt.Score) AS Winner_Score,
       MIN(mt.Score) AS Loser_Score
FROM MATCHES m
INNER JOIN MATCH_TEAM mt ON m.Match_ID = mt.Match_ID
INNER JOIN TOURNAMENT t ON m.Tournament_ID = t.Tournament_ID
GROUP BY m.Match_ID, m.Match_Date, m.Stage, t.Name
HAVING MAX(mt.Score) - MIN(mt.Score) = 1
ORDER BY m.Match_Date;


-- Query 18: Players who belong to a team that has won at least one Final.
-- Features: IN subquery
SELECT pl.Nickname,
       tm.Name AS Team,
       pl.Salary
FROM PLAYER pl
INNER JOIN TEAM tm ON pl.Team_ID = tm.Team_ID
WHERE pl.Team_ID IN (SELECT mt.Team_ID
                     FROM MATCH_TEAM mt
                     INNER JOIN MATCHES m ON mt.Match_ID = m.Match_ID
                     WHERE m.Stage = 'Final'
                       AND mt.Is_Winner = 1)
ORDER BY tm.Name, pl.Salary DESC;


-- Query 19: Do players perform differently in different stages? (average rating and points per stage)
-- Features: INNER JOIN, AVG, COUNT, GROUP BY, ORDER BY
SELECT m.Stage,
       COUNT(*) AS Stat_Records,
       CAST(AVG(ps.Rating) AS DECIMAL(4,2)) AS Avg_Rating,
       CAST(AVG(CAST(ps.Points_Scored AS DECIMAL(10,2))) AS DECIMAL(5,2)) AS Avg_Points,
       CAST(AVG(CAST(ps.Assists AS DECIMAL(10,2))) AS DECIMAL(5,2)) AS Avg_Assists
FROM MATCHES m
INNER JOIN PLAYER_STATS ps ON m.Match_ID = ps.Match_ID
GROUP BY m.Stage
ORDER BY Avg_Rating DESC;


/* ==========================================================
   SECTION 4: ORGANIZATION AND MONEY
   ========================================================== */

-- Query 20: Referee workload: matches officiated and how many of them were Finals.
-- Features: LEFT JOIN, COUNT, SUM with CASE, GROUP BY
SELECT r.Full_Name AS Referee,
       r.License_Level,
       COUNT(m.Match_ID) AS Matches_Officiated,
       SUM(CASE WHEN m.Stage = 'Final' THEN 1 ELSE 0 END) AS Finals_Officiated
FROM REFEREE r
LEFT JOIN MATCHES m ON r.Referee_ID = m.Referee_ID
GROUP BY r.Referee_ID, r.Full_Name, r.License_Level
ORDER BY Matches_Officiated DESC, Finals_Officiated DESC;


-- Query 21: Tournaments that have no matches yet.
-- Features: LEFT JOIN + IS NULL
SELECT t.Tournament_ID,
       t.Name,
       t.Status,
       t.Start_Date
FROM TOURNAMENT t
LEFT JOIN MATCHES m ON t.Tournament_ID = m.Tournament_ID
WHERE m.Match_ID IS NULL;


-- Query 22: Registration overview per tournament: how many teams are Approved / Pending / Rejected,
-- and the registration fees collected from approved teams.
-- Features: LEFT JOIN, SUM with CASE, GROUP BY
SELECT t.Name AS Tournament,
       SUM(CASE WHEN r.Status = 'Approved' THEN 1 ELSE 0 END) AS Approved,
       SUM(CASE WHEN r.Status = 'Pending'  THEN 1 ELSE 0 END) AS Pending,
       SUM(CASE WHEN r.Status = 'Rejected' THEN 1 ELSE 0 END) AS Rejected,
       SUM(CASE WHEN r.Status = 'Approved' THEN t.Registration_Fee ELSE 0 END) AS Fees_From_Approved_Teams
FROM TOURNAMENT t
LEFT JOIN REGISTRATION r ON t.Tournament_ID = r.Tournament_ID
GROUP BY t.Tournament_ID, t.Name
ORDER BY t.Tournament_ID;


-- Query 23: Top 3 sponsors by total money contributed (and how many tournaments they sponsor).
-- Features: INNER JOIN, SUM, COUNT, GROUP BY, TOP
SELECT TOP 3
       sp.Name AS Sponsor,
       sp.Sponsor_Type,
       COUNT(*) AS Tournaments_Sponsored,
       SUM(s.Amount) AS Total_Contribution
FROM SPONSOR sp
INNER JOIN SPONSORSHIP s ON sp.Sponsor_ID = s.Sponsor_ID
GROUP BY sp.Sponsor_ID, sp.Name, sp.Sponsor_Type
ORDER BY Total_Contribution DESC;


-- Query 24: Money balance per tournament: sponsorship income vs total prize pool.
-- The two totals are calculated in separate subqueries so the rows are not multiplied by the joins.
-- Features: LEFT JOIN with derived tables, ISNULL, SUM
SELECT t.Name AS Tournament,
       ISNULL(sp.Total_Sponsorship, 0) AS Sponsorship_Income,
       ISNULL(pz.Total_Prizes, 0) AS Prize_Pool,
       ISNULL(sp.Total_Sponsorship, 0) - ISNULL(pz.Total_Prizes, 0) AS Balance
FROM TOURNAMENT t
LEFT JOIN (SELECT Tournament_ID, SUM(Amount) AS Total_Sponsorship
           FROM SPONSORSHIP
           GROUP BY Tournament_ID) sp ON t.Tournament_ID = sp.Tournament_ID
LEFT JOIN (SELECT Tournament_ID, SUM(Amount) AS Total_Prizes
           FROM PRIZE
           GROUP BY Tournament_ID) pz ON t.Tournament_ID = pz.Tournament_ID
ORDER BY t.Tournament_ID;


-- Query 25: Tournaments whose total prize pool is above the average prize pool.
-- Features: GROUP BY, HAVING with a subquery (subquery inside a subquery)
SELECT t.Name AS Tournament,
       SUM(p.Amount) AS Prize_Pool
FROM TOURNAMENT t
INNER JOIN PRIZE p ON t.Tournament_ID = p.Tournament_ID
GROUP BY t.Tournament_ID, t.Name
HAVING SUM(p.Amount) > (SELECT AVG(Pool)
                        FROM (SELECT SUM(Amount) AS Pool
                              FROM PRIZE
                              GROUP BY Tournament_ID) AS Pools)
ORDER BY Prize_Pool DESC;


/* ==========================================================
   SECTION 5: DATA QUALITY CHECKS
   These rules cannot be enforced by a simple constraint, so we verify them with queries.
   Both queries should return NO ROWS if the data is consistent.
   ========================================================== */

-- Query 26: Every match must have exactly 2 teams and exactly 1 winner.
-- Features: GROUP BY, HAVING with OR
SELECT Match_ID,
       COUNT(*) AS Teams_Count,
       SUM(CAST(Is_Winner AS INT)) AS Winners_Count
FROM MATCH_TEAM
GROUP BY Match_ID
HAVING COUNT(*) <> 2
    OR SUM(CAST(Is_Winner AS INT)) <> 1;


-- Query 27: Every player in PLAYER_STATS must belong to one of the teams that played that match.
-- Features: NOT EXISTS (correlated subquery)
SELECT ps.Player_ID,
       ps.Match_ID
FROM PLAYER_STATS ps
INNER JOIN PLAYER pl ON ps.Player_ID = pl.Player_ID
WHERE NOT EXISTS (SELECT 1
                  FROM MATCH_TEAM mt
                  WHERE mt.Match_ID = ps.Match_ID
                    AND mt.Team_ID = pl.Team_ID);
