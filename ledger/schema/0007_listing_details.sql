-- A listing can carry the client's own description of what is sold, next to the
-- seller's, and the kind of file its picture is (so it is served as that kind and
-- nothing else).
ALTER TABLE listing ADD COLUMN client_description TEXT;
ALTER TABLE listing ADD COLUMN picture_type TEXT;
