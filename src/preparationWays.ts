import { localizeCanonicalToolName, localizeRegionLabel } from './localization/gameplayKo';
import { withKoreanParticle } from './localization/koreanRuleTerms';
import { TOOL_BY_ID } from './rules/data/tools';
import { TOOL_UPGRADE_BY_ID } from './rules/data/upgrades';
import { GUILD_SERVICE_BY_ID } from './rules/data/services';
import type { CanonicalToolState } from './rules/toolEngine';

/** What one Tool or lesson lets the apothecary do to a Remedy, as the apothecary stands now. */
export interface PreparationWay {
  id: string;
  name: string;
  page: number;
  /** Its own entry in the rulebook panel. */
  entryId?: string;
  /** What it does, for the ways that carry a rule of their own. */
  does?: string;
  /** The tool at hand; or what is missing and where it comes from. */
  lines: string[];
  price?: string;
}

interface WayRule {
  id: string;
  name: string;
  page: number;
  does?: string;
  toolId?: string;
  upgradeId?: string;
  /** Jaws and paws are never lost (p.12). */
  always?: boolean;
  condition?: string;
}

/** One row for each Tool, so nothing is said twice: p.12 basic Tools, p.62-63 market Tools, p.66 Upgrades, p.180 the PURIFY technique. */
const WAYS: readonly WayRule[] = [
  { id: 'grind', name: '갈기 · 부수기', page: 12, toolId: 'mortar-and-pestle' },
  { id: 'boil', name: '끓이기 · 우려내기', page: 12, toolId: 'camp-kettle' },
  { id: 'chew', name: '씹기 · 소화하기', page: 12, toolId: 'teeth', always: true },
  { id: 'add', name: '넣기 · 바르기', page: 12, toolId: 'paws', always: true },
  { id: 'cook', name: '요리하기', page: 62, toolId: 'copper-frying-pan' },
  { id: 'distil', name: '증류하기 · 보존하기', page: 62, toolId: 'big-iron-cauldron', does: '보존한 치료제는 오래가요. 요리한 야생 사과를 넣어도 보존돼요.' },
  { id: 'catalyse', name: '촉매로 합치기', page: 63, toolId: 'glass-alembic', does: '약효가 같은 재료 둘의 수치를 하나로 합쳐요.' },
  { id: 'pound', name: '가루로 빻기', page: 66, upgradeId: 'granite-mortar', does: '우려내어 쓰는 식물을 무게 없는 가루나 차로 만들어 둬요.' },
  { id: 'double-boil', name: '이중탕', page: 66, upgradeId: 'double-boiler', does: '끓이거나 우려낸 재료가 치료제에 하나뿐이면 그 약효가 1 세져요.' },
  { id: 'purify', name: '정화하기', page: 180, condition: 'purify-trained', does: '마지막 재료를 산맥에서 모았다면 치료제의 [FOUL]을 모두 없애요.' }
];

const usable = (tool: CanonicalToolState) => !tool.broken && !tool.consumed;
const trinkets = (count: unknown) => typeof count === 'number' && count > 0 ? `장신구 ${count}개` : undefined;

const soldAt = (places: readonly string[]): string => {
  const regions = places.filter(place => / Settlement$/.test(place)).map(place => localizeRegionLabel(place.replace(/ Settlement$/, '')));
  return regions.length ? `${regions.join('·')} 정착지에서 구해요.` : '어느 정착지나 도시에서든 구해요.';
};

const missing = (way: WayRule, tools: readonly CanonicalToolState[]): Pick<PreparationWay, 'lines' | 'price'> => {
  if (way.condition) return { lines: ['봄에 산맥에서 채집하다 ‘특별한 기술’을 만나면 배워요. 길드 명성이 ‘신망 있음’ 이상이어야 해요.'] };
  const upgrade = way.upgradeId ? TOOL_UPGRADE_BY_ID.get(way.upgradeId) : undefined;
  const toolId = upgrade?.baseToolId || way.toolId!;
  const name = localizeCanonicalToolName(upgrade?.canonicalName || toolId);
  if (tools.some(tool => tool.broken && tool.toolId === toolId && (!upgrade || tool.upgradeId === upgrade.id))) {
    return { lines: [`${withKoreanParticle(name, '이')} 부서져 있어요. 고치면 다시 할 수 있어요.`] };
  }
  const needed = `${withKoreanParticle(name, '이')} 있어야 해요.`;
  if (upgrade) return {
    lines: [`${needed} 산맥 정착지나 도시의 대장장이가 ${withKoreanParticle(localizeCanonicalToolName(toolId), '을')} 고쳐 줘요.`],
    price: trinkets(GUILD_SERVICE_BY_ID.get('smithing')?.cost)
  };
  // A lost basic Tool is not sold by name but as the 1-Trinket replacement (p.62).
  const sold = TOOL_BY_ID.get(TOOL_BY_ID.get(toolId)?.category === 'basic' ? 'basic-tools-replacement' : toolId);
  return { lines: [`${needed} ${soldAt(sold?.purchaseLocations || [])}`], price: trinkets(sold?.cost) };
};

export const preparationWays = (tools: readonly CanonicalToolState[], conditions: readonly string[]): { now: PreparationWay[]; later: PreparationWay[] } => {
  const now: PreparationWay[] = [];
  const later: PreparationWay[] = [];
  WAYS.forEach(way => {
    const { id, name, page, does } = way;
    const entryId = way.condition ? 'encounter:foraging-mountain-10-spring' : `tool:${way.upgradeId || way.toolId}`;
    const held = tools.find(tool => usable(tool) && (way.upgradeId ? tool.upgradeId === way.upgradeId : tool.toolId === way.toolId));
    if (way.condition ? conditions.includes(way.condition) : held || way.always) {
      const upgrade = held?.upgradeId ? TOOL_UPGRADE_BY_ID.get(held.upgradeId)?.canonicalName : undefined;
      const by = way.condition ? '산맥에서 배운 기술' : localizeCanonicalToolName(upgrade || held?.toolId || way.toolId!);
      now.push({ id, name, page, entryId, does, lines: [by] });
    } else later.push({ id, name, page, entryId, does, ...missing(way, tools) });
  });
  return { now, later };
};
