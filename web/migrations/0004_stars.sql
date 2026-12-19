-- The repository's star count as GitHub last gave it, in one row, so that all Worker instances share one lookup an hour.
-- "checkedAt" is when a lookup was last started, in milliseconds since 1970.
create table "repoStars" ("id" integer not null primary key check ("id" = 1), "stars" integer, "checkedAt" integer not null);
