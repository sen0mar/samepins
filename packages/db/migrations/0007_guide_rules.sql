-- What Drizzle can't say about the tables of 0006_guides.sql, then what the app may do with them
-- (docs/database/tables-guides.md).

-- A guide and its version point to each other: this key is checked when the transaction ends. With
-- the guide's own id in it, a guide can't show the version of another one.
ALTER TABLE app.guides
  ADD CONSTRAINT guides_current_version_fk FOREIGN KEY (current_version_id, id)
  REFERENCES app.guide_versions (id, guide_id) DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
-- Also checked at the end, so that two days or two stops can swap places.
ALTER TABLE app.guide_days
  ADD CONSTRAINT guide_days_order_unique UNIQUE (version_id, day_number)
  DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE app.guide_stops
  ADD CONSTRAINT guide_stops_order_unique UNIQUE (day_id, position)
  DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
-- Only the seller's own photos, and a photo in use can't be deleted. Checked at the end too: when a
-- demo account expires, its photos and its guides go in the same transaction, in any order.
ALTER TABLE app.guide_versions
  ADD CONSTRAINT guide_versions_cover_photo_fk FOREIGN KEY (cover_photo_id, seller_id)
  REFERENCES app.photos (id, owner_id) DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
ALTER TABLE app.guide_stop_photos
  ADD CONSTRAINT guide_stop_photos_photo_fk FOREIGN KEY (photo_id, seller_id)
  REFERENCES app.photos (id, owner_id) DEFERRABLE INITIALLY DEFERRED;
--> statement-breakpoint
-- Buyers keep what they paid for: once published, a version can only be replaced by the next one
-- (published → superseded). A replaced one can be deleted whole, a published one only with its guide.
CREATE FUNCTION app.forbid_frozen_version_changes() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF OLD.state = 'draft' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF TG_OP = 'DELETE' THEN
    IF OLD.state = 'superseded'
      OR NOT EXISTS (SELECT FROM app.guides WHERE id = OLD.guide_id) THEN
      RETURN OLD;
    END IF;
  ELSIF OLD.state = 'published' AND NEW.state = 'superseded'
    AND to_jsonb(NEW) - 'state' - 'updated_at' = to_jsonb(OLD) - 'state' - 'updated_at' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'guide version % is frozen', OLD.id;
END $$;
--> statement-breakpoint
CREATE TRIGGER forbid_frozen_version_changes
  BEFORE UPDATE OR DELETE ON app.guide_versions
  FOR EACH ROW EXECUTE FUNCTION app.forbid_frozen_version_changes();
--> statement-breakpoint
-- The same for its days, stops and their photos, new ones included. When the version itself is being
-- deleted it is already gone here, and its parts may go too.
CREATE FUNCTION app.forbid_frozen_part_changes() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  version_ids uuid[];
BEGIN
  -- OLD is null for a new row, NEW for a deleted one.
  IF TG_TABLE_NAME = 'guide_stop_photos' THEN
    SELECT array_agg(version_id) INTO version_ids
    FROM app.guide_stops WHERE id IN (OLD.stop_id, NEW.stop_id);
  ELSE
    version_ids := ARRAY[OLD.version_id, NEW.version_id];
  END IF;

  IF EXISTS (
    SELECT FROM app.guide_versions WHERE id = ANY (version_ids) AND state <> 'draft'
  ) THEN
    RAISE EXCEPTION 'this guide version is frozen';
  END IF;

  RETURN COALESCE(NEW, OLD);
END $$;
--> statement-breakpoint
CREATE TRIGGER forbid_frozen_version_changes
  BEFORE INSERT OR UPDATE OR DELETE ON app.guide_days
  FOR EACH ROW EXECUTE FUNCTION app.forbid_frozen_part_changes();
--> statement-breakpoint
CREATE TRIGGER forbid_frozen_version_changes
  BEFORE INSERT OR UPDATE OR DELETE ON app.guide_stops
  FOR EACH ROW EXECUTE FUNCTION app.forbid_frozen_part_changes();
--> statement-breakpoint
CREATE TRIGGER forbid_frozen_version_changes
  BEFORE INSERT OR UPDATE OR DELETE ON app.guide_stop_photos
  FOR EACH ROW EXECUTE FUNCTION app.forbid_frozen_part_changes();
--> statement-breakpoint
-- Read only: until the guide editor exists (build step 4.2), only the sample guide's program writes
-- here, as the owner of the tables.
GRANT SELECT ON app.photos, app.guides, app.guide_versions, app.guide_days, app.guide_stops,
  app.guide_stop_photos TO rti_app;
