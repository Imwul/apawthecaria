import type { JournalTab } from '../sessionNavigation';

/** Decorative opening: Custard and Scoxduba on the forest path; chapters keep the supplied rulebook art. */
export default function FolioFrontispiece({ chapter = 'play', opening = false }: { chapter?: JournalTab; opening?: boolean }) {
  const art = chapter === 'map' || chapter === 'livingArchive'
    ? { src: '/art/rulebook-barrow.jpg', width: 1145 }
    : chapter === 'play'
      ? { src: '/art/rulebook-cover.jpg', width: 1195 }
      : { src: '/art/rulebook-workbench.jpg', width: 1195 };
  return <div className={`folio-frontispiece${opening ? '' : ' folio-frontispiece--chapter'}`} aria-hidden="true">
    {opening
      ? <img className="folio-frontispiece__art mascot-art" src="/art/mascots-walking.webp" alt="" width="960" height="640" />
      : <img className="folio-frontispiece__art" src={art.src} alt="" width={art.width} height="844" />}
    {opening && <><div className="folio-frontispiece__copy">
      <p className="folio-frontispiece__title">숲의 작은 약제사에게</p>
      <p className="folio-frontispiece__note">커스타드와 스콕스두바가 함께 걸을 준비를 마쳤어요. 길을 걷고, 약초를 찾고, 만난 이의 이야기를 남깁니다.</p>
    </div></>}
  </div>;
}
