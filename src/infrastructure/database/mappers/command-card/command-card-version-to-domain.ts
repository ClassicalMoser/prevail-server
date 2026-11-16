import type { CommandCard } from '@classicalmoser/prevail-rules/domain';
import { parseIfJson } from '@infrastructure/database/parse-if-json';
import type {
  CommandCardVersionDb,
  PartialCard,
} from '@infrastructure/database/db-types';
import { formatVersionTriple } from '../version/format-version-triple';
import { isStoredCommandCardDefinition } from './is-stored-command-card-definition';

/**
 * Rebuild a domain command card from a version row.
 *
 * Identity and name live in columns. Initiative, modifiers, command, round
 * effect, unit support, and cost come from the JSON definition. The version
 * string is rebuilt from the triple columns so a stale `version` inside the
 * JSON cannot disagree with the row.
 *
 * @param version - One command-card version row.
 * @returns The domain card for that row.
 */
const commandCardVersionMapperToDomain = (
  version: CommandCardVersionDb,
): CommandCard => {
  // The definition is JSONB; postgres.js may hand it back as text or object.
  // It is checked for the fields a card is read from, so a damaged column
  // fails here, naming the version, rather than as a card with no command.
  const partialCard: PartialCard = parseIfJson(
    version.command_card_definition,
    isStoredCommandCardDefinition,
    `command card version ${version.command_card_version_id} definition`,
  );
  const versionLabel = formatVersionTriple({
    major: version.version_major,
    minor: version.version_minor,
    patch: version.version_patch,
  });
  const card: CommandCard = {
    id: version.command_card_id,
    name: version.command_card_name,
    ...partialCard,
    version: versionLabel,
  };
  return card;
};

export { commandCardVersionMapperToDomain };
