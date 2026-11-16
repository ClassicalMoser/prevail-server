--
-- 0002: an index for a player's army list, positive card quantities,
-- time-zone-aware timestamps everywhere, and a note on armies.public.
--
-- Apply once, after 0001_baseline.sql. Every step is safe on existing rows:
-- nothing is deleted, and no existing army changes what it holds.
--

BEGIN;

--
-- A player's army list, and every owned-army read and write, filter armies by
-- user_id. Without an index each of those scans the whole table.
--
-- Not CONCURRENTLY, which cannot run inside a transaction; the armies table
-- is small, so the brief write lock is the simpler trade.
--

CREATE INDEX IF NOT EXISTS armies_user_id_idx
    ON public.armies USING btree (user_id);

--
-- An army holds a card one or more times; a quantity of zero or less is not
-- a card in the army at all. The server never writes one (a unit count is at
-- least 1, a command card is always 1).
--
-- NOT VALID: the check applies to every new or changed row at once, but is
-- not run against rows already stored, so applying this cannot fail on old
-- data. The block below then validates each constraint only if no stored row
-- breaks it, and otherwise leaves it NOT VALID and says so. Policy is that an
-- army is never made unloadable or rewritten behind its owner's back, so
-- offending rows are reported, not deleted; fix them by hand, then run
-- ALTER TABLE ... VALIDATE CONSTRAINT.
--

ALTER TABLE public.army_unit_cards
    ADD CONSTRAINT army_unit_cards_quantity_positive CHECK (quantity > 0) NOT VALID;

ALTER TABLE public.army_command_cards
    ADD CONSTRAINT army_command_cards_quantity_positive CHECK (quantity > 0) NOT VALID;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.army_unit_cards WHERE quantity <= 0) THEN
        RAISE NOTICE 'army_unit_cards has rows with quantity <= 0; army_unit_cards_quantity_positive left NOT VALID';
    ELSE
        ALTER TABLE public.army_unit_cards
            VALIDATE CONSTRAINT army_unit_cards_quantity_positive;
    END IF;

    IF EXISTS (SELECT 1 FROM public.army_command_cards WHERE quantity <= 0) THEN
        RAISE NOTICE 'army_command_cards has rows with quantity <= 0; army_command_cards_quantity_positive left NOT VALID';
    ELSE
        ALTER TABLE public.army_command_cards
            VALIDATE CONSTRAINT army_command_cards_quantity_positive;
    END IF;
END
$$;

--
-- unit_card_versions.created_at is the one timestamp column without a time
-- zone; every other table's is timestamptz. A bare timestamp means whatever
-- zone the session that wrote it was in, so versions could not be ordered
-- reliably against command-card versions or certifications.
--
-- Stored values were written by DEFAULT now() and are read as UTC here. If the
-- database's TimeZone setting was not UTC when they were written, change
-- 'UTC' below to that zone before applying.
--

ALTER TABLE public.unit_card_versions
    ALTER COLUMN created_at TYPE timestamp with time zone
    USING created_at AT TIME ZONE 'UTC';

--
-- Every new army is public by default. Whether a player's armies should be
-- visible to others unless they choose otherwise is not decided yet.
--

COMMENT ON COLUMN public.armies.public IS
    'TODO: the default (true) is undecided. Should a new army be public unless its owner hides it, or private unless they share it?';

COMMIT;
