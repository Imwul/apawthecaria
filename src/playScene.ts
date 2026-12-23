/** The one page the play screen shows. Everything else waits until this one is done. */
export type PlayScene = 'barrow' | 'journey-over' | 'left-off' | 'archive' | 'ending' | 'clinic' | 'road' | 'start' | 'rest' | 'market';

export interface PlaySceneFacts {
  /** The last page of a Barrow, still being read. */
  barrowOver: boolean;
  /** The last page of a Journey, still being read. */
  journeyOver: boolean;
  journeyActive: boolean;
  /** No Journey is on and the next one is being prepared, rather than resting or shopping. */
  starting: boolean;
  /** A scene whose window was closed before it was finished. */
  leftOff: 'manual' | 'encounter' | 'forage' | null;
  archivePending: boolean;
  /** Somebody is being cared for. */
  patient: boolean;
  /** p.37: hours left over after the cure. */
  scrounging: boolean;
  /** p.25: somebody here needs help before the next Move. */
  helpNeeded: boolean;
  /** Someone an older version of the app left unmourned. */
  farewell: boolean;
  arrivalOpen: boolean;
  delve: boolean;
  /** A Barrow that this stop has not delved into yet (p.116). */
  barrowHere: boolean;
  chased: boolean;
  atDestination: boolean;
  canMove: boolean;
  /** p.37: a Settlement or City has a market to browse on the way out. */
  town: boolean;
}

export interface PlaySceneChoice {
  now: PlayScene;
  /** Pages the rules also leave open here. They are offered in one line at the end of the page. */
  also: PlayScene[];
}

export const playSceneOf = (facts: PlaySceneFacts): PlaySceneChoice => {
  const home: PlayScene = facts.starting ? 'start' : 'rest';
  const only = (now: PlayScene, ...also: Array<PlayScene | false | ''>): PlaySceneChoice =>
    ({ now, also: also.filter((scene): scene is PlayScene => Boolean(scene) && scene !== now) });

  if (facts.barrowOver) return only('barrow');
  if (facts.journeyOver) return only('journey-over');
  // At the bedside an unfinished search is the first line of the clinic's own page.
  if (facts.leftOff && !(facts.leftOff === 'forage' && facts.patient)) {
    return only('left-off', facts.journeyActive ? facts.patient && 'clinic' : home);
  }
  if (facts.archivePending) return only('archive');
  if (!facts.journeyActive) return only(home);

  const barrow = facts.delve || facts.barrowHere && !facts.chased;
  if (facts.patient) return only('clinic', barrow && 'barrow');
  if (facts.delve) return only('barrow', facts.scrounging && 'clinic');
  if (facts.scrounging && !facts.atDestination) return only('clinic', facts.town && 'market');
  if (facts.helpNeeded && !facts.atDestination && !facts.barrowHere) return only('clinic');

  const visit = facts.farewell || facts.scrounging || facts.arrivalOpen;
  if (facts.farewell) return only('clinic', facts.canMove && 'road', facts.atDestination && 'ending');
  if (facts.atDestination) return only('ending', barrow && 'barrow', visit && 'clinic');
  if (barrow) return only('barrow', facts.canMove && 'road');
  if (facts.canMove) return only('road', visit && 'clinic', facts.town && 'market');
  return only('clinic');
};

/** A page the player turned to stays open only while the same page would otherwise be shown. */
export const openScene = (choice: PlaySceneChoice, turned: { from: PlayScene; to: PlayScene } | null): PlayScene =>
  turned && turned.from === choice.now && choice.also.includes(turned.to) ? turned.to : choice.now;
