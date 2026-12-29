-- Forecasts are the evidence for later claims, so rows can be added but never changed.
CREATE FUNCTION refuse_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'projections are append-only'; END $$;
CREATE TRIGGER projections_append_only BEFORE UPDATE OR DELETE ON projections FOR EACH ROW EXECUTE FUNCTION refuse_change();
