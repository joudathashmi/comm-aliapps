import React, { useState, useEffect, useRef, useCallback } from 'react';
import SlashMenu from './SlashMenu.jsx';
import BlockContextMenu from './BlockContextMenu.jsx';
import ExcelBlock from './ExcelBlock.jsx';
import ToggleBlockComponent from './ToggleBlock.jsx';
import { base44 } from '@/api/base44Client';
import { Image, Clipboard, Scissors, Copy, Undo2, Redo2, Video, Upload } from 'lucide-react';

const genId = () => Math.random().toString(36).slice(2, 10);
const mkBlock = (type = 'paragraph', extra = {}) => ({ id: genId(), type, content: '', checked: false, ...extra });

// ─── Emoji Picker ─────────────────────────────────────────────────────────────

const EMOJI_CATEGORIES = [
  {
    label: '📄 مستندات',
    emojis: ['📄','📝','📃','📋','📑','🗒️','🗓️','📅','📆','📇','🗃️','🗂️','📁','📂','🗄️','📊','📈','📉','📰','🗞️','📓','📔','📒','📕','📗','📘','📙','📚','📖','🔖','📌','📍','✂️','🖇️','📎','🔗','📐','📏','🖊️','🖋️','✒️','✏️','🖍️','📝','🗑️','🗳️','📬','📭','📮','📯','📢','📣'],
  },
  {
    label: '💡 أفكار',
    emojis: ['💡','🧠','🎯','🔍','🔎','💭','🗯️','💬','🗨️','🤔','✨','🌟','⭐','🌠','💫','🎉','🎊','🥳','🎈','🎀','🏆','🥇','🎖️','🏅','🌈','🌀','🔮','🪄','✅','☑️','❎','🔴','🟠','🟡','🟢','🔵','🟣','⚫','⚪','🟤','🔶','🔷','🔸','🔹','🔺','🔻','💠','🔘','🔲','🔳'],
  },
  {
    label: '💼 عمل',
    emojis: ['💼','🏢','🏗️','⚙️','🔧','🔨','🛠️','🪛','🔩','⚗️','🧪','🔬','🔭','💰','💵','💴','💶','💷','💸','💳','🏦','📤','📥','📦','📬','📭','📮','🖊️','🖋️','✏️','📊','📈','📉','💹','🏛️','⚖️','🔑','🗝️','🏷️','🔐','🔒','🔓','🔎','📋','📌','📍','🗺️','🗓️','⏰','⏱️','⏳','🕐','🕑','🕒'],
  },
  {
    label: '😊 وجوه',
    emojis: ['😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩','😘','😗','😚','😙','🥲','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨','😐','😑','😶','😏','😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕','🤢','🤧','🥵','🥶','🥴','😵','🤯','🤠','🥳','🥸','😎','🤓','🧐','😕','😟','🙁','☹️','😮','😯','😲','😳','🥺','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣','😞','😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀','☠️','💩','🤡','👹','👺','👻','👽','👾','🤖'],
  },
  {
    label: '👋 أشخاص',
    emojis: ['👋','🤚','✋','🖖','👌','🤌','🤏','✌️','🤞','🤟','🤘','🤙','👈','👉','👆','🖕','👇','☝️','👍','👎','✊','👊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✍️','💅','🤳','💪','🦾','🦵','🦶','👂','🦻','👃','👀','👁️','👅','👄','🫦','🦷','👶','🧒','👦','👧','🧑','👱','👨','🧔','👩','🧓','👴','👵','🙍','🙎','🙅','🙆','💁','🙋','🧏','🙇','🤦','🤷','👮','🕵️','💂','🥷','👷','🫅','🤴','👸','👳','👲','🧕','🤵','👰','🤰','🫃','🤱','👼'],
  },
  {
    label: '❤️ قلوب',
    emojis: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💖','💗','💓','💞','💕','💟','❣️','💔','❤️‍🔥','❤️‍🩹','🫀','💌','💘','💝','🫶','🩷','🩵','🩶'],
  },
  {
    label: '🐶 حيوانات',
    emojis: ['🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🙈','🙉','🙊','🐔','🐧','🐦','🐤','🦆','🦅','🦉','🦇','🐺','🐗','🐴','🦄','🐝','🐛','🦋','🐌','🐞','🐜','🦟','🦗','🕷️','🦂','🐢','🐍','🦎','🦖','🦕','🐙','🦑','🦐','🦞','🦀','🐡','🐠','🐟','🐬','🐳','🐋','🦈','🦭','🐊','🐅','🐆','🦓','🦍','🦧','🦣','🐘','🦛','🦏','🐪','🐫','🦒','🦘','🦬','🐃','🐂','🐄','🐎','🐖','🐏','🐑','🦙','🐐','🦌','🐕','🐩','🦮','🐈','🪶','🐓','🦃','🦤','🦚','🦜','🦢','🦩','🕊️','🐇','🦝','🦨','🦡','🦫','🦦','🦥','🐁','🐀','🐿️','🦔'],
  },
  {
    label: '🌿 طبيعة',
    emojis: ['🌿','🌱','🌾','🍀','☘️','🌸','🌺','🌻','🌹','🌷','💐','🌳','🌲','🌴','🌵','🍁','🍂','🍃','🌊','🔥','💧','💦','🌬️','🌀','🌈','⚡','❄️','☃️','⛄','🌙','🌛','🌜','🌝','🌞','⭐','🌟','💫','✨','🌍','🌏','🌎','🗺️','🏔️','⛰️','🌋','🗻','🏕️','🏖️','🏜️','🏝️','🏞️','🌅','🌄','🌠','🎇','🎆','🌇','🌆','🏙️','🌃','🌌','🌉','🌁','☀️','🌤️','⛅','🌥️','🌦️','🌧️','⛈️','🌩️','🌨️','🌫️','🌪️'],
  },
  {
    label: '🍔 طعام',
    emojis: ['🍎','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍈','🍒','🍑','🥭','🍍','🥥','🥝','🍅','🫒','🥑','🍆','🥔','🥕','🌽','🌶️','🫑','🥒','🥬','🥦','🧄','🧅','🍄','🥜','🫘','🌰','🍞','🥐','🥖','🫓','🥨','🥯','🧀','🥚','🍳','🧈','🥞','🧇','🥓','🥩','🍗','🍖','🌭','🍔','🍟','🍕','🫔','🌮','🌯','🥙','🧆','🥚','🍿','🧂','🥫','🍱','🍘','🍙','🍚','🍛','🍜','🍝','🍠','🍢','🍣','🍤','🍥','🥮','🍡','🥟','🥠','🥡','🦪','🍦','🍧','🍨','🍩','🍪','🎂','🍰','🧁','🥧','🍫','🍬','🍭','🍮','🍯','🍷','🍸','🍹','🧃','🥤','🧋','☕','🫖','🍵','🧉','🍺','🍻','🥂'],
  },
  {
    label: '🚀 تقنية',
    emojis: ['💻','🖥️','🖨️','⌨️','🖱️','📱','📲','☎️','📞','📟','📠','📺','📷','📸','📹','🎥','📽️','🎞️','📡','🔋','🔌','💾','💿','📀','🖲️','🕹️','🗜️','⌚','🤖','🛸','🚀','🛰️','🔭','🔬','⚗️','🧪','🧫','🧬','💉','🩸','💊','🩹','🩺','🩻','🦾','🦿'],
  },
  {
    label: '🎨 إبداع وفن',
    emojis: ['🎨','🖌️','🖍️','✏️','📐','📏','🗺️','🧭','🎭','🎬','🎤','🎧','🎼','🎵','🎶','🎷','🎸','🎹','🥁','🎺','🎻','🪕','🎮','🕹️','🎲','🧩','♟️','🪆','🎠','🎡','🎢','🎪','🤹','🎭','🎨','🖼️','🎰','🚂','🚃','🚄','🚅','🚆','🚇','🚈','🚉','🚊','🚝','🚞','🚋','🚌','🚍','🚎','🚐','🚑','🚒','🚓','🚔','🚕','🚖','🚗','🚘','🚙','🚚','🚛','🚜','🏎️','🏍️','🛵','🛺','🚲','🛴','🛹','🛼','🚏','🛣️','🛤️'],
  },
  {
    label: '🏠 أماكن',
    emojis: ['🏠','🏡','🏢','🏣','🏤','🏥','🏦','🏧','🏨','🏩','🏪','🏫','🏬','🏭','🏯','🏰','💒','🗼','🗽','⛪','🕌','🛕','🕍','⛩️','🕋','⛲','⛺','🌁','🌃','🏙️','🌄','🌅','🌆','🌇','🌉','🏕️','🏖️','🏗️','🧱','🏘️','🏚️','🌠','🎇','🎆','🌌'],
  },
  {
    label: '⚽ رياضة',
    emojis: ['⚽','🏀','🏈','⚾','🥎','🎾','🏐','🏉','🥏','🎱','🪀','🏓','🏸','🏒','🏑','🥍','🏏','🪃','🥅','⛳','🪁','🎣','🤿','🎽','🎿','🛷','🥌','🎯','🪄','🎱','🔫','🥊','🥋','🎖️','🏆','🥇','🥈','🥉','🏅','🎗️','🏋️','🤸','🏊','🚴','🤾','🧘','🤺','🏇','⛷️','🏂','🪂','🏄','🚣','🧗','🚵','🎠'],
  },
  {
    label: '✈️ سفر',
    emojis: ['✈️','🚀','🛸','🚁','🛶','⛵','🚢','🛥️','🛳️','⛴️','🚤','🛩️','🛫','🛬','🪂','💺','🚂','🚃','🚄','🚅','🚆','🚇','🚈','🚉','🚊','🚝','🚞','🚋','🚌','🚍','🚎','🚐','🚑','🚒','🚓','🚔','🚕','🚖','🚗','🚘','🚙','🛻','🚚','🚛','🚜','🏎️','🏍️','🛵','🚲','🛴','🛹','🛼','🛺','🚏','🛣️','🛤️','⛽','🚧','⚓','🪝','⛵','🛟','🪢','🗺️','🧳','🌍','🌏','🌎','🗾','🧭','🏔️','⛰️','🌋','🗻','🏕️','🏖️','🏜️','🏝️','🏞️'],
  },
  {
    label: '🚩 أعلام',
    isFlags: true,
    flags: [
      { code: 'sa', name: 'السعودية' },
      { code: 'ae', name: 'الإمارات' },
      { code: 'kw', name: 'الكويت' },
      { code: 'bh', name: 'البحرين' },
      { code: 'qa', name: 'قطر' },
      { code: 'om', name: 'عُمان' },
      { code: 'ye', name: 'اليمن' },
      { code: 'jo', name: 'الأردن' },
      { code: 'lb', name: 'لبنان' },
      { code: 'sy', name: 'سوريا' },
      { code: 'iq', name: 'العراق' },
      { code: 'ps', name: 'فلسطين' },
      { code: 'eg', name: 'مصر' },
      { code: 'ly', name: 'ليبيا' },
      { code: 'tn', name: 'تونس' },
      { code: 'dz', name: 'الجزائر' },
      { code: 'ma', name: 'المغرب' },
      { code: 'sd', name: 'السودان' },
      { code: 'so', name: 'الصومال' },
      { code: 'er', name: 'إريتريا' },
      { code: 'dj', name: 'جيبوتي' },
      { code: 'km', name: 'جزر القمر' },
      { code: 'mr', name: 'موريتانيا' },
      { code: 'us', name: 'أمريكا' },
      { code: 'gb', name: 'بريطانيا' },
      { code: 'fr', name: 'فرنسا' },
      { code: 'de', name: 'ألمانيا' },
      { code: 'it', name: 'إيطاليا' },
      { code: 'es', name: 'إسبانيا' },
      { code: 'ru', name: 'روسيا' },
      { code: 'cn', name: 'الصين' },
      { code: 'jp', name: 'اليابان' },
      { code: 'kr', name: 'كوريا الجنوبية' },
      { code: 'in', name: 'الهند' },
      { code: 'pk', name: 'باكستان' },
      { code: 'tr', name: 'تركيا' },
      { code: 'ir', name: 'إيران' },
      { code: 'id', name: 'إندونيسيا' },
      { code: 'my', name: 'ماليزيا' },
      { code: 'th', name: 'تايلاند' },
      { code: 'au', name: 'أستراليا' },
      { code: 'ca', name: 'كندا' },
      { code: 'br', name: 'البرازيل' },
      { code: 'ar', name: 'الأرجنتين' },
      { code: 'mx', name: 'المكسيك' },
      { code: 'za', name: 'جنوب أفريقيا' },
      { code: 'ng', name: 'نيجيريا' },
      { code: 'ke', name: 'كينيا' },
      { code: 'et', name: 'إثيوبيا' },
      { code: 'ua', name: 'أوكرانيا' },
      { code: 'nl', name: 'هولندا' },
      { code: 'be', name: 'بلجيكا' },
      { code: 'ch', name: 'سويسرا' },
      { code: 'se', name: 'السويد' },
      { code: 'no', name: 'النرويج' },
      { code: 'dk', name: 'الدنمارك' },
      { code: 'fi', name: 'فنلندا' },
      { code: 'gr', name: 'اليونان' },
      { code: 'pt', name: 'البرتغال' },
      { code: 'pl', name: 'بولندا' },
      { code: 'il', name: 'إسرائيل' },
      { code: 'sg', name: 'سنغافورة' },
      { code: 'nz', name: 'نيوزيلندا' },
    ],
  },
  {
    label: '🔣 رموز',
    emojis: ['♈','♉','♊','♋','♌','♍','♎','♏','♐','♑','♒','♓','⛎','🔯','🪬','🧿','🔱','⚜️','🔰','♻️','✅','❎','🔴','🟠','🟡','🟢','🔵','🟣','🟤','⚫','⚪','🔶','🔷','🔸','🔹','🔺','🔻','💠','🔘','🔲','🔳','▪️','▫️','◾','◽','◼️','◻️','⬛','⬜','🟥','🟧','🟨','🟩','🟦','🟪','🟫','❤️','🔔','🔕','📳','📴','📵','📶','📷','📸','🔇','🔈','🔉','🔊','📢','📣','🔔','🔕','🎵','🎶','⚠️','🚸','⛔','🚫','🚳','🚭','🚯','🚱','🚷','📵','🔞','💯','🔅','🔆','🔱','⚜️','🔰','♻️','🅰️','🅱️','🆎','🆑','🆒','🆓','🆔','🆕','🆖','🆗','🆘','🆙','🆚'],
  },
];

function EmojiPicker({ current, onChange, onClose, onImageUpload }) {
  const [activeCategory, setActiveCategory] = React.useState(0);
  const [search, setSearch] = React.useState('');
  const [tab, setTab] = React.useState('emoji'); // 'emoji' | 'image'
  const [uploading, setUploading] = React.useState(false);

  const activeCat = EMOJI_CATEGORIES[activeCategory];
  const filtered = search.trim()
    ? EMOJI_CATEGORIES.flatMap(c => c.emojis || []).filter((_, i) => i < 80)
    : (activeCat.emojis || []);

  const handleImageFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onChange(`img:${file_url}`);
      onClose();
    } catch {}
    setUploading(false);
  };

  return (
    <div
      className="absolute top-full right-0 mt-1 z-50 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden"
      style={{ width: 320 }}
      dir="rtl"
      onClick={e => e.stopPropagation()}
    >
      {/* Top tabs: Emoji / Image */}
      <div className="flex border-b border-gray-100">
        <button
          onMouseDown={ev => { ev.preventDefault(); setTab('emoji'); }}
          className={`flex-1 py-2 text-sm font-medium transition-colors ${tab === 'emoji' ? 'text-indigo-600 border-b-2 border-indigo-500' : 'text-gray-500 hover:text-gray-700'}`}
        >
          😊 إيموجي
        </button>
        <button
          onMouseDown={ev => { ev.preventDefault(); setTab('image'); }}
          className={`flex-1 py-2 text-sm font-medium transition-colors ${tab === 'image' ? 'text-indigo-600 border-b-2 border-indigo-500' : 'text-gray-500 hover:text-gray-700'}`}
        >
          🖼️ صورة
        </button>
      </div>

      {tab === 'image' ? (
        <div className="p-4 flex flex-col items-center gap-3">
          {current && current.startsWith('img:') && (
            <img src={current.replace('img:', '')} alt="" className="w-16 h-16 object-cover rounded-xl border border-gray-200 mb-1" />
          )}
          <label className={`flex flex-col items-center justify-center gap-2 w-full border-2 border-dashed rounded-xl p-6 cursor-pointer transition-all ${uploading ? 'border-indigo-300 bg-indigo-50' : 'border-gray-200 hover:border-indigo-300 hover:bg-indigo-50'}`}>
            {uploading ? (
              <>
                <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
                <span className="text-sm text-indigo-600">جاري الرفع...</span>
              </>
            ) : (
              <>
                <Image className="w-8 h-8 text-gray-400" />
                <span className="text-sm text-gray-500 font-medium">انقر لرفع صورة</span>
                <span className="text-xs text-gray-400">PNG, JPG, GIF, WebP</span>
              </>
            )}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={uploading}
              onChange={e => handleImageFile(e.target.files[0])}
            />
          </label>
          {current && current.startsWith('img:') && (
            <button
              onMouseDown={ev => { ev.preventDefault(); onChange('📄'); onClose(); }}
              className="text-xs text-red-500 hover:text-red-700 underline"
            >
              إزالة الصورة والعودة لإيموجي
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Search */}
          <div className="px-3 pt-3 pb-2">
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="🔍 ابحث عن أيقونة..."
              className="w-full px-3 py-1.5 text-sm bg-gray-50 border border-gray-200 rounded-xl outline-none focus:border-indigo-300 placeholder-gray-400"
              dir="rtl"
              autoFocus
            />
          </div>

          {/* Category tabs */}
          {!search.trim() && (
            <div className="flex gap-0.5 px-2 pb-2 overflow-x-auto scrollbar-hide">
              {EMOJI_CATEGORIES.map((cat, i) => (
                <button
                  key={i}
                  onMouseDown={ev => { ev.preventDefault(); setActiveCategory(i); }}
                  className={`flex-shrink-0 px-2 py-1 text-xs rounded-lg transition-colors whitespace-nowrap ${activeCategory === i ? 'bg-indigo-100 text-indigo-700 font-semibold' : 'text-gray-500 hover:bg-gray-100'}`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}

          {/* Emoji grid */}
          <div className="px-3 pb-3 max-h-48 overflow-y-auto">
            {activeCat.isFlags ? (
              <div className="grid grid-cols-8 gap-0.5">
                {(search.trim()
                  ? activeCat.flags.filter(f => f.name.includes(search))
                  : activeCat.flags
                ).map(f => (
                  <button
                    key={f.code}
                    onMouseDown={ev => { ev.preventDefault(); onChange(`🏳️:${f.code}`); onClose(); }}
                    title={f.name}
                    className={`w-9 h-9 flex items-center justify-center rounded-xl hover:bg-gray-100 transition-colors overflow-hidden ${current === `🏳️:${f.code}` ? 'ring-2 ring-indigo-400' : ''}`}
                  >
                    <img
                      src={`https://flagcdn.com/w40/${f.code}.png`}
                      alt={f.name}
                      className="w-7 h-5 object-cover rounded-sm"
                    />
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-8 gap-0.5">
                {filtered.map((e, idx) => (
                  <button
                    key={`${e}-${idx}`}
                    onMouseDown={ev => { ev.preventDefault(); onChange(e); onClose(); }}
                    title={e}
                    className={`w-9 h-9 text-xl flex items-center justify-center rounded-xl hover:bg-gray-100 transition-colors ${current === e ? 'bg-indigo-100 ring-1 ring-indigo-300' : ''}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Toggle Block ─────────────────────────────────────────────────────────────

const TOGGLE_COLORS = [
  { key: 'gray',   bg: 'bg-gray-50',   border: 'border-gray-200',   header: 'bg-gray-100',   dot: 'bg-gray-400',   label: 'رمادي' },
  { key: 'blue',   bg: 'bg-blue-50',   border: 'border-blue-200',   header: 'bg-blue-100',   dot: 'bg-blue-400',   label: 'أزرق' },
  { key: 'green',  bg: 'bg-green-50',  border: 'border-green-200',  header: 'bg-green-100',  dot: 'bg-green-400',  label: 'أخضر' },
  { key: 'yellow', bg: 'bg-yellow-50', border: 'border-yellow-200', header: 'bg-yellow-100', dot: 'bg-yellow-400', label: 'أصفر' },
  { key: 'orange', bg: 'bg-orange-50', border: 'border-orange-200', header: 'bg-orange-100', dot: 'bg-orange-400', label: 'برتقالي' },
  { key: 'red',    bg: 'bg-red-50',    border: 'border-red-200',    header: 'bg-red-100',    dot: 'bg-red-400',    label: 'أحمر' },
  { key: 'purple', bg: 'bg-purple-50', border: 'border-purple-200', header: 'bg-purple-100', dot: 'bg-purple-400', label: 'بنفسجي' },
  { key: 'pink',   bg: 'bg-pink-50',   border: 'border-pink-200',   header: 'bg-pink-100',   dot: 'bg-pink-400',   label: 'وردي' },
];

function ToggleBlock({ block, isFocused, onFocus, onChange, onKeyDown, blockRef, onBlockContextMenu, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver, anyDragging, index, addBlock, deleteBlock, updateBlock, allBlocks, save, title, icon, refs, handleKeyDown }) {
  const [isOpen, setIsOpen] = React.useState(block.toggleOpen !== false);
  const [showColorPicker, setShowColorPicker] = React.useState(false);
  const [childSlash, setChildSlash] = React.useState({ visible: false, blockId: null, query: '', anchorRect: null });
  const elRef = React.useRef(null);
  const isComposing = React.useRef(false);

  const setRef = el => {
    elRef.current = el;
    if (typeof blockRef === 'function') blockRef(el);
    else if (blockRef) blockRef.current = el;
  };

  React.useEffect(() => {
    const el = elRef.current;
    if (!el || document.activeElement === el) return;
    const newContent = block.content || '';
    if (el.innerHTML !== newContent) el.innerHTML = newContent;
  }, [block.content, block.id]);

  const emit = el => {
    let html = el.innerHTML || '';
    if (html.endsWith('<br>')) html = html.slice(0, -4);
    onChange(block.id, { content: html });
  };

  const handleToggle = () => {
    const newOpen = !isOpen;
    setIsOpen(newOpen);
    onChange(block.id, { toggleOpen: newOpen });
  };

  const handleInput = e => { if (!isComposing.current) emit(e.currentTarget); };
  const handleCompositionStart = () => { isComposing.current = true; };
  const handleCompositionEnd = e => { isComposing.current = false; emit(e.currentTarget); };
  const handlePaste = e => {
    const html = e.clipboardData?.getData('text/html') || '';
    const plain = e.clipboardData?.getData('text/plain') || '';
    if (html) {
      e.preventDefault();
      const text = plain || (() => { const tmp = document.createElement('div'); tmp.innerHTML = html; return tmp.innerText || ''; })();
      document.execCommand('insertText', false, text);
    }
  };

  const placeholder = isFocused ? 'عنوان البوكس...' : '';

  // Child blocks inside toggle
  const colorKey = block.toggleColor || 'gray';
  const color = TOGGLE_COLORS.find(c => c.key === colorKey) || TOGGLE_COLORS[0];

  const childBlocks = block.children || [];

  const updateChildBlock = (childId, changes) => {
    const newChildren = childBlocks.map(c => c.id === childId ? { ...c, ...changes } : c);
    onChange(block.id, { children: newChildren });

    // Slash detection for child blocks
    if (changes.content !== undefined) {
      const tmp = document.createElement('div');
      tmp.innerHTML = changes.content;
      const val = tmp.innerText || '';
      const si = val.lastIndexOf('/');
      if (si !== -1 && (si === 0 || /\s/.test(val[si - 1]))) {
        const query = val.slice(si + 1);
        if (!query.includes(' ')) {
          const el = refs.current[`child_${childId}`];
          const rect = el?.getBoundingClientRect();
          setChildSlash({ visible: true, blockId: childId, query, anchorRect: rect || null });
        } else {
          setChildSlash(s => s.blockId === childId ? { ...s, visible: false } : s);
        }
      } else {
        setChildSlash(s => s.blockId === childId ? { ...s, visible: false } : s);
      }
    }
  };

  const addChildBlock = (afterId, type = 'paragraph') => {
    const nb = mkBlock(type);
    const idx = childBlocks.findIndex(c => c.id === afterId);
    const newChildren = [...childBlocks];
    newChildren.splice(idx + 1, 0, nb);
    onChange(block.id, { children: newChildren });
    setTimeout(() => refs.current[`child_${nb.id}`]?.focus(), 20);
    return nb.id;
  };

  const deleteChildBlock = (childId) => {
    if (childBlocks.length <= 1) return; // keep at least one
    const newChildren = childBlocks.filter(c => c.id !== childId);
    onChange(block.id, { children: newChildren });
  };

  const handleChildSlashSelect = (type) => {
    const { blockId } = childSlash;
    setChildSlash({ visible: false, blockId: null, query: '', anchorRect: null });
    if (!blockId) return;

    // Strip slash+query from the child element
    const el = refs.current[`child_${blockId}`];
    let cleanText = '';
    if (el) {
      const tmp = document.createElement('div');
      tmp.innerHTML = el.innerHTML || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      cleanText = slashPos !== -1 ? text.slice(0, slashPos) : text;
      el.innerText = cleanText;
    }

    if (type === 'toggle') {
      // Convert the child block into a nested toggle block
      const newChildren = childBlocks.map(c => {
        if (c.id !== blockId) return c;
        const tmp = document.createElement('div');
        tmp.innerHTML = c.content || '';
        const text = tmp.innerText || '';
        const slashPos = text.lastIndexOf('/');
        const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
        return { ...c, type: 'toggle', content: clean, toggleOpen: true, children: [mkBlock('paragraph')] };
      });
      onChange(block.id, { children: newChildren });
      // Focus the nested toggle header
      setTimeout(() => refs.current[`child_${blockId}`]?.focus(), 30);
      return;
    }

    const newChildren = childBlocks.map(c => {
      if (c.id !== blockId) return c;
      const tmp = document.createElement('div');
      tmp.innerHTML = c.content || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
      return { ...c, type, content: clean };
    });
    onChange(block.id, { children: newChildren });
    setTimeout(() => refs.current[`child_${blockId}`]?.focus(), 20);
  };

  return (
    <div
      className={`relative group/block rounded-xl border transition-all my-1 ${color.border} ${color.bg} ${isDragOver ? 'border-t-2 border-indigo-400' : ''} ${isDragging ? 'opacity-40' : ''}`}
      onDragOver={e => { if (anyDragging) { e.preventDefault(); onDragOver(block.id); } }}
      onDrop={e => { e.preventDefault(); onDrop(block.id); }}
      onDragEnd={onDragEnd}
    >
      {/* Drag handle */}
      <span
        draggable
        onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
        className="absolute -right-6 top-2 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none z-10"
        title="اسحب لإعادة الترتيب"
      >⠿</span>

      {/* Header row */}
      <div className={`flex items-center gap-2 px-3 py-2 rounded-t-xl ${color.header}`} dir="rtl">
        <button
          onClick={handleToggle}
          className="flex-shrink-0 w-5 h-5 flex items-center justify-center text-gray-500 hover:text-indigo-500 transition-all"
          title={isOpen ? 'إغلاق' : 'فتح'}
        >
          <span style={{ display: 'inline-block', transition: 'transform 0.2s', transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)', fontSize: '12px' }}>▶</span>
        </button>

        {/* Color picker button */}
        <div className="relative flex-shrink-0">
          <button
            onClick={e => { e.stopPropagation(); setShowColorPicker(v => !v); }}
            className={`w-4 h-4 rounded-full border-2 border-white shadow transition-transform hover:scale-110 ${color.dot}`}
            title="تغيير لون البوكس"
          />
          {showColorPicker && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setShowColorPicker(false)} />
              <div className="absolute top-6 right-0 z-50 bg-white rounded-xl shadow-2xl border border-gray-100 p-2 flex gap-1.5 flex-wrap w-[156px]" dir="rtl" onClick={e => e.stopPropagation()}>
                {TOGGLE_COLORS.map(c => (
                  <button
                    key={c.key}
                    onClick={() => { onChange(block.id, { toggleColor: c.key }); setShowColorPicker(false); }}
                    title={c.label}
                    className={`w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${c.dot} ${colorKey === c.key ? 'border-gray-700 scale-110' : 'border-white'}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
        <div
          ref={setRef}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          onInput={handleInput}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (isOpen) {
                // Focus or create first child
                if (childBlocks.length === 0) {
                  const nb = mkBlock('paragraph');
                  onChange(block.id, { children: [nb] });
                  setTimeout(() => refs.current[`child_${nb.id}`]?.focus(), 20);
                } else {
                  refs.current[`child_${childBlocks[0].id}`]?.focus();
                }
              } else {
                // Toggle is closed — add a new block after this toggle in the parent
                onKeyDown(e, block.id, index);
              }
            } else if (e.key === 'Backspace') {
              const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
              if (text === '') {
                e.preventDefault();
                onKeyDown(e, block.id, index);
              }
            } else {
              onKeyDown(e, block.id, index);
            }
          }}
          onFocus={() => onFocus(block.id)}
          onPaste={handlePaste}
          onContextMenu={e => { e.preventDefault(); e.stopPropagation(); onBlockContextMenu(e, block.id); }}
          data-placeholder={placeholder}
          className="flex-1 outline-none bg-transparent break-words min-h-[1.75rem] note-block text-[15px] font-semibold text-gray-800 leading-7"
          style={{ caretColor: 'auto', textAlign: 'right' }}
        />
      </div>

      {/* Slash menu for child blocks */}
      <SlashMenu
        visible={childSlash.visible}
        query={childSlash.query}
        anchorRect={childSlash.anchorRect}
        onSelect={handleChildSlashSelect}
        onClose={() => setChildSlash(s => ({ ...s, visible: false }))}
      />

      {/* Children area */}
      {isOpen && (
        <div className={`border-t ${color.border} px-4 py-2 space-y-0.5`} dir="rtl">
          {childBlocks.length === 0 ? (
            <div
              className="text-sm text-gray-400 py-2 cursor-text"
              onClick={() => {
                const nb = mkBlock('paragraph');
                onChange(block.id, { children: [nb] });
                setTimeout(() => refs.current[`child_${nb.id}`]?.focus(), 20);
              }}
            >
              انقر هنا للكتابة داخل البوكس...
            </div>
          ) : (
            childBlocks.map((child, ci) => {
              let childNumCounter = 0;
              if (child.type === 'numbered') childNumCounter++;
              return (
                <ChildBlock
                  key={child.id}
                  block={child}
                  index={ci}
                  isFocused={false}
                  onFocus={() => {}}
                  refs={refs}
                  onChange={updateChildBlock}
                  onKeyDown={(e, childId) => {
                    if (e.key === 'Escape') {
                      setChildSlash(s => ({ ...s, visible: false }));
                      return;
                    }
                    if (e.key === 'Enter') {
                      if (childSlash.visible) return; // let SlashMenu handle it
                      e.preventDefault();
                      addChildBlock(childId);
                    } else if (e.key === 'Backspace') {
                      const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
                      if (text === '' && childBlocks.length > 1) {
                        e.preventDefault();
                        deleteChildBlock(childId);
                      }
                    }
                  }}
                  blockRef={el => { if (el) refs.current[`child_${child.id}`] = el; }}
                  numberedIndex={childNumCounter}
                />
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

// ─── Nested Toggle Child Block ────────────────────────────────────────────────

function NestedToggleChildBlock({ block, index, onFocus, onChange, onKeyDown, blockRef, refs }) {
  const elRef = React.useRef(null);
  const [nestedOpen, setNestedOpen] = React.useState(block.toggleOpen !== false);
  const [nestedSlash, setNestedSlash] = React.useState({ visible: false, blockId: null, query: '', anchorRect: null });

  const nestedColorKey = block.toggleColor || 'gray';
  const nestedColor = TOGGLE_COLORS.find(c => c.key === nestedColorKey) || TOGGLE_COLORS[0];
  const nestedChildren = block.children || [];

  const updateNestedChild = (childId, changes) => {
    const newChildren = nestedChildren.map(c => c.id === childId ? { ...c, ...changes } : c);
    onChange(block.id, { children: newChildren });
    if (changes.content !== undefined && refs) {
      const tmp = document.createElement('div');
      tmp.innerHTML = changes.content;
      const val = tmp.innerText || '';
      const si = val.lastIndexOf('/');
      if (si !== -1 && (si === 0 || /\s/.test(val[si - 1]))) {
        const query = val.slice(si + 1);
        if (!query.includes(' ')) {
          const el = refs.current[`child_${block.id}_${childId}`];
          const rect = el?.getBoundingClientRect();
          setNestedSlash({ visible: true, blockId: childId, query, anchorRect: rect || null });
        } else {
          setNestedSlash(s => s.blockId === childId ? { ...s, visible: false } : s);
        }
      } else {
        setNestedSlash(s => s.blockId === childId ? { ...s, visible: false } : s);
      }
    }
  };

  const addNestedChild = (afterId) => {
    const nb = mkBlock('paragraph');
    const idx = nestedChildren.findIndex(c => c.id === afterId);
    const newChildren = [...nestedChildren];
    newChildren.splice(idx + 1, 0, nb);
    onChange(block.id, { children: newChildren });
    if (refs) setTimeout(() => refs.current[`child_${block.id}_${nb.id}`]?.focus(), 20);
  };

  const deleteNestedChild = (childId) => {
    if (nestedChildren.length <= 1) return;
    const newChildren = nestedChildren.filter(c => c.id !== childId);
    onChange(block.id, { children: newChildren });
  };

  const handleNestedSlashSelect = (type) => {
    const { blockId } = nestedSlash;
    setNestedSlash({ visible: false, blockId: null, query: '', anchorRect: null });
    if (!blockId) return;
    const el = refs?.current[`child_${block.id}_${blockId}`];
    if (el) {
      const tmp = document.createElement('div');
      tmp.innerHTML = el.innerHTML || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      el.innerText = slashPos !== -1 ? text.slice(0, slashPos) : text;
    }
    const newChildren = nestedChildren.map(c => {
      if (c.id !== blockId) return c;
      const tmp = document.createElement('div');
      tmp.innerHTML = c.content || '';
      const text = tmp.innerText || '';
      const slashPos = text.lastIndexOf('/');
      const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
      return { ...c, type, content: clean };
    });
    onChange(block.id, { children: newChildren });
    if (refs) setTimeout(() => refs.current[`child_${block.id}_${blockId}`]?.focus(), 20);
  };

  return (
    <div className={`rounded-xl border my-1 ${nestedColor.border} ${nestedColor.bg}`}>
      <SlashMenu
        visible={nestedSlash.visible}
        query={nestedSlash.query}
        anchorRect={nestedSlash.anchorRect}
        onSelect={handleNestedSlashSelect}
        onClose={() => setNestedSlash(s => ({ ...s, visible: false }))}
      />
      <div className={`flex items-center gap-2 px-3 py-1.5 rounded-t-xl ${nestedColor.header}`} dir="rtl">
        <button
          onClick={() => { const o = !nestedOpen; setNestedOpen(o); onChange(block.id, { toggleOpen: o }); }}
          className="flex-shrink-0 w-5 h-5 flex items-center justify-center text-gray-500 hover:text-indigo-500"
        >
          <span style={{ display: 'inline-block', transition: 'transform 0.2s', transform: nestedOpen ? 'rotate(90deg)' : 'rotate(0deg)', fontSize: '12px' }}>▶</span>
        </button>
        <div
          ref={el => {
            elRef.current = el;
            if (typeof blockRef === 'function') blockRef(el);
            else if (blockRef) blockRef.current = el;
          }}
          contentEditable
          suppressContentEditableWarning
          dir="rtl"
          onInput={e => { let html = e.currentTarget.innerHTML || ''; if (html.endsWith('<br>')) html = html.slice(0, -4); onChange(block.id, { content: html }); }}
          onKeyDown={e => {
            if (e.key === 'Enter') { e.preventDefault(); if (nestedOpen && nestedChildren.length > 0 && refs) refs.current[`child_${block.id}_${nestedChildren[0].id}`]?.focus(); }
            else onKeyDown(e, block.id, index);
          }}
          onFocus={() => onFocus(block.id)}
          data-placeholder="عنوان البوكس الفرعي..."
          className="flex-1 outline-none bg-transparent break-words min-h-[1.5rem] note-block text-[14px] font-semibold text-gray-800 leading-7"
          style={{ caretColor: 'auto', textAlign: 'right' }}
        />
      </div>
      {nestedOpen && (
        <div className={`border-t ${nestedColor.border} px-3 py-1.5 space-y-0.5`} dir="rtl">
          {nestedChildren.length === 0 ? (
            <div className="text-xs text-gray-400 py-1 cursor-text" onClick={() => {
              const nb = mkBlock('paragraph');
              onChange(block.id, { children: [nb] });
              if (refs) setTimeout(() => refs.current[`child_${block.id}_${nb.id}`]?.focus(), 20);
            }}>انقر هنا للكتابة...</div>
          ) : (
            nestedChildren.map((nc, ni) => (
              <ChildBlock
                key={nc.id}
                block={nc}
                index={ni}
                isFocused={false}
                onFocus={() => {}}
                onChange={updateNestedChild}
                onKeyDown={(e, cId) => {
                  if (e.key === 'Escape') { setNestedSlash(s => ({ ...s, visible: false })); return; }
                  if (e.key === 'Enter') { if (nestedSlash.visible) return; e.preventDefault(); addNestedChild(cId); }
                  else if (e.key === 'Backspace') {
                    const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
                    if (text === '' && nestedChildren.length > 1) { e.preventDefault(); deleteNestedChild(cId); }
                  }
                }}
                blockRef={el => { if (el && refs) refs.current[`child_${block.id}_${nc.id}`] = el; }}
                refs={refs}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}

// ─── Child Block (inside toggle) ──────────────────────────────────────────────

function ChildBlock({ block, index, numberedIndex, isFocused, onFocus, onChange, onKeyDown, blockRef, refs }) {
  const elRef = React.useRef(null);
  const isComposing = React.useRef(false);

  // All hooks must be called unconditionally before any early return
  React.useEffect(() => {
    if (block.type === 'toggle') return; // skip DOM sync for toggle type
    const el = elRef.current;
    if (!el || document.activeElement === el) return;
    const newContent = block.content || '';
    if (el.innerHTML !== newContent) el.innerHTML = newContent;
  }, [block.content, block.id, block.type]);

  // If this child block is itself a toggle, delegate to dedicated component
  if (block.type === 'toggle') {
    return (
      <NestedToggleChildBlock
        block={block}
        index={index}
        onFocus={onFocus}
        onChange={onChange}
        onKeyDown={onKeyDown}
        blockRef={blockRef}
        refs={refs}
      />
    );
  }

  const setRef = el => {
    elRef.current = el;
    if (typeof blockRef === 'function') blockRef(el);
    else if (blockRef) blockRef.current = el;
  };

  const emit = el => {
    let html = el.innerHTML || '';
    if (html.endsWith('<br>')) html = html.slice(0, -4);
    onChange(block.id, { content: html });
  };

  const handleInput = e => { if (!isComposing.current) emit(e.currentTarget); };
  const handleCompositionStart = () => { isComposing.current = true; };
  const handleCompositionEnd = e => { isComposing.current = false; emit(e.currentTarget); };
  const handlePaste = e => {
    const html = e.clipboardData?.getData('text/html') || '';
    const plain = e.clipboardData?.getData('text/plain') || '';
    if (html) {
      e.preventDefault();
      const text = plain || (() => { const tmp = document.createElement('div'); tmp.innerHTML = html; return tmp.innerText || ''; })();
      document.execCommand('insertText', false, text);
    }
  };

  const typeStyles = {
    paragraph: 'text-[14px] text-gray-700 leading-7',
    h1: 'text-2xl font-bold text-gray-900 leading-tight pt-2 pb-1',
    h2: 'text-xl font-bold text-gray-800 leading-snug pt-2',
    h3: 'text-lg font-semibold text-gray-700 pt-1',
    bullet: 'text-[14px] text-gray-700 leading-7',
    numbered: 'text-[14px] text-gray-700 leading-7',
    checkbox: `text-[14px] leading-7 ${block.checked ? 'text-gray-400 line-through' : 'text-gray-700'}`,
    code: 'font-mono text-xs text-emerald-400 leading-relaxed',
    quote: 'text-[14px] text-gray-500 italic leading-7',
  };

  const wrapStyles = {
    code: 'bg-gray-900 rounded-lg px-3 py-2 my-0.5',
    quote: 'border-r-4 border-indigo-300 pr-3 my-0.5 bg-indigo-50/40 rounded-l-lg py-1',
  }[block.type] || '';

  return (
    <div className={`flex items-start gap-2 rounded-lg px-1 py-0.5 transition-colors hover:bg-gray-100 ${wrapStyles}`}>
      {block.type === 'bullet' && <span className="flex-shrink-0 text-indigo-400 font-bold text-base leading-7 mt-0.5">•</span>}
      {block.type === 'numbered' && <span className="flex-shrink-0 text-gray-400 text-sm font-medium leading-7 mt-0.5 min-w-[1.5rem] text-left">{numberedIndex}.</span>}
      {block.type === 'checkbox' && (
        <input
          type="checkbox"
          checked={block.checked || false}
          onChange={e => onChange(block.id, { checked: e.target.checked })}
          className="flex-shrink-0 mt-[6px] w-4 h-4 rounded accent-indigo-500 cursor-pointer border-gray-300"
        />
      )}
      <div
        ref={setRef}
        contentEditable
        suppressContentEditableWarning
        dir={block.dir || 'rtl'}
        onInput={handleInput}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        onKeyDown={e => onKeyDown(e, block.id, index)}
        onFocus={() => onFocus(block.id)}
        onPaste={handlePaste}
        data-placeholder="اكتب هنا، أو اضغط '/' للأوامر..."
        className={`flex-1 outline-none bg-transparent break-words min-h-[1.75rem] note-block ${typeStyles[block.type] || typeStyles.paragraph}`}
        style={{ caretColor: 'auto', textAlign: block.textAlign || 'right' }}
      />
    </div>
  );
}

// ─── Video Block ─────────────────────────────────────────────────────────────

function VideoBlock({ block, isFocused, onFocus, onChange, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver, anyDragging }) {
  const [uploading, setUploading] = React.useState(false);
  const inputRef = React.useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      onChange(block.id, { content: file_url });
    } catch {}
    setUploading(false);
  };

  return (
    <div
      className={`relative group/block py-1 rounded-xl transition-all ${isFocused ? 'ring-2 ring-indigo-400 ring-offset-2' : 'hover:ring-1 hover:ring-gray-300'} ${isDragOver ? 'border-t-2 border-indigo-400' : ''} ${isDragging ? 'opacity-40' : ''}`}
      onClick={(e) => { e.stopPropagation(); onFocus(block.id); }}
      onDragOver={e => { if (anyDragging) { e.preventDefault(); onDragOver(block.id); } }}
      onDrop={e => { e.preventDefault(); onDrop(block.id); }}
      onDragEnd={onDragEnd}
    >
      {/* Drag handle */}
      <span
        draggable
        onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
        className="absolute -right-6 top-2 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none z-10"
        title="اسحب لإعادة الترتيب"
      >⠿</span>

      {/* Hidden file input — always mounted so inputRef works in both states */}
      <input
        ref={inputRef}
        type="file"
        accept="video/*"
        className="hidden"
        disabled={uploading}
        onChange={e => handleFile(e.target.files[0])}
      />

      {block.content ? (
        <div className="rounded-xl overflow-hidden bg-black">
          <video
            src={block.content}
            controls
            className="w-full max-h-[500px] rounded-xl"
            onClick={e => e.stopPropagation()}
          />
          {isFocused && (
            <div className="flex items-center justify-between bg-gray-900 px-3 py-2 gap-2" dir="rtl">
              <span className="text-xs text-gray-400 truncate flex-1">{block.content.split('/').pop()}</span>
              <button
                onClick={(e) => { e.stopPropagation(); inputRef.current?.click(); }}
                className="text-xs text-indigo-400 hover:text-indigo-300 flex items-center gap-1 shrink-0"
              >
                {uploading ? <div className="w-3 h-3 border border-indigo-400 border-t-transparent rounded-full animate-spin" /> : <Upload className="w-3 h-3" />}
                {uploading ? 'جاري الرفع...' : 'استبدال'}
              </button>
            </div>
          )}
        </div>
      ) : (
        <label
          className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-200 rounded-xl p-8 cursor-pointer hover:border-indigo-300 hover:bg-indigo-50 transition-all"
          onClick={e => { e.stopPropagation(); inputRef.current?.click(); }}
        >
          {uploading ? (
            <>
              <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
              <span className="text-sm text-indigo-600">جاري رفع الفيديو...</span>
            </>
          ) : (
            <>
              <Video className="w-8 h-8 text-gray-400" />
              <span className="text-sm text-gray-500 font-medium">انقر لرفع فيديو</span>
              <span className="text-xs text-gray-400">MP4, WebM, MOV, AVI</span>
            </>
          )}
        </label>
      )}
    </div>
  );
}

// ─── Single Block ─────────────────────────────────────────────────────────────

function Block({ block, index, numberedIndex, isFocused, onFocus, onChange, onKeyDown, blockRef, onImageUpload, isOnly, onBlockContextMenu, onDragStart, onDragOver, onDrop, onDragEnd, isDragging, isDragOver, anyDragging }) {
  const elRef = useRef(null);
  const isComposing = useRef(false);

  const setRef = el => {
    elRef.current = el;
    if (typeof blockRef === 'function') blockRef(el);
    else if (blockRef) blockRef.current = el;
  };

  useEffect(() => {
    const el = elRef.current;
    if (!el || document.activeElement === el) return;
    // Use innerHTML to preserve formatting (bold, colors, italic, etc.)
    const newContent = block.content || '';
    // Only update if content actually differs (avoid cursor reset)
    if (el.innerHTML !== newContent) el.innerHTML = newContent;
  }, [block.content, block.id]);

  const emit = el => {
    // Save innerHTML to preserve formatting
    let html = el.innerHTML || '';
    // Normalize trailing <br> added by browser
    if (html.endsWith('<br>')) html = html.slice(0, -4);
    onChange(block.id, { content: html });
  };

  const handleInput = e => { if (!isComposing.current) emit(e.currentTarget); };
  const handleCompositionStart = () => { isComposing.current = true; };
  const handleCompositionEnd = e => { isComposing.current = false; emit(e.currentTarget); };
  const handlePaste = e => {
    // Intercept paste to strip HTML and paste plain text only
    const html = e.clipboardData?.getData('text/html') || '';
    const plain = e.clipboardData?.getData('text/plain') || '';
    // If clipboard has HTML (from browser copy), force plain text insertion
    if (html) {
      e.preventDefault();
      const text = plain || (() => {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        return tmp.innerText || '';
      })();
      document.execCommand('insertText', false, text);
    }
    // If plain text only, let browser handle it normally
  };

  const placeholder = isFocused ? {
    paragraph: "اكتب شيئاً، أو اضغط '/' للأوامر...",
    h1: 'عنوان كبير', h2: 'عنوان متوسط', h3: 'عنوان صغير',
    bullet: 'عنصر قائمة...', numbered: 'عنصر مرقم...', checkbox: 'مهمة جديدة...',
    code: 'أدخل الكود هنا...', quote: 'اكتب اقتباساً...',
  }[block.type] || '' : '';

  const dragHandleProps = {
    draggable: true,
    onDragStart: (e) => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); },
    onDragOver: (e) => { e.preventDefault(); onDragOver(block.id); },
    onDrop: (e) => { e.preventDefault(); onDrop(block.id); },
    onDragEnd: onDragEnd,
  };

  if (block.type === 'divider') {
    return (
      <div
        className={`relative group/block py-3 ${isDragOver ? 'border-t-2 border-indigo-400' : ''} ${isDragging ? 'opacity-40' : ''}`}
        onDragOver={e => { if (anyDragging) { e.preventDefault(); onDragOver(block.id); } }}
        onDrop={e => { e.preventDefault(); onDrop(block.id); }}
        onDragEnd={onDragEnd}
      >
        {/* Drag handle — outside, on the right margin */}
        <span
          draggable
          onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
          className="absolute -right-6 top-1/2 -translate-y-1/2 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none"
          title="اسحب لإعادة الترتيب"
        >
          ⠿
        </span>
        <div className="h-px bg-gray-200 rounded" />
      </div>
    );
  }

  if (block.type === 'image') {
    return (
      <div
        className={`relative group/block py-1 cursor-pointer select-none rounded-xl transition-all ${isFocused ? 'ring-2 ring-indigo-400 ring-offset-2' : 'hover:ring-1 hover:ring-gray-300'} ${isDragOver ? 'border-t-2 border-indigo-400' : ''} ${isDragging ? 'opacity-40' : ''}`}
        onClick={(e) => { e.stopPropagation(); onFocus(block.id); }}
        onDragOver={e => { if (anyDragging) { e.preventDefault(); onDragOver(block.id); } }}
        onDrop={e => { e.preventDefault(); onDrop(block.id); }}
        onDragEnd={onDragEnd}
      >
        {/* Drag handle — outside, on the right margin */}
        <span
          draggable
          onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
          className="absolute -right-6 top-2 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none z-10"
          title="اسحب لإعادة الترتيب"
        >
          ⠿
        </span>
        {block.content ? (
          <>
            <img src={block.content} alt="" className="max-w-full rounded-xl pointer-events-none" />
            {isFocused && (
              <div className="absolute inset-0 bg-indigo-500/10 rounded-xl flex items-center justify-center">
                <span className="bg-black/60 text-white text-xs rounded-lg px-3 py-1.5 font-medium">
                  Backspace / Delete للحذف
                </span>
              </div>
            )}
          </>
        ) : (
          <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-200 rounded-xl p-8 cursor-pointer hover:border-indigo-300 hover:bg-indigo-50 transition-all">
            <Image className="w-7 h-7 text-gray-400" />
            <span className="text-sm text-gray-500">انقر لرفع صورة</span>
            <input type="file" accept="image/*" className="hidden" onChange={e => onImageUpload(block.id, e.target.files[0])} />
          </label>
        )}
      </div>
    );
  }

  const typeStyles = {
    paragraph: 'text-[15px] text-gray-800 leading-7',
    h1: 'text-3xl font-bold text-gray-900 leading-tight pt-6 pb-1',
    h2: 'text-2xl font-bold text-gray-800 leading-snug pt-4 pb-0.5',
    h3: 'text-xl font-semibold text-gray-700 pt-3',
    bullet: 'text-[15px] text-gray-800 leading-7',
    numbered: 'text-[15px] text-gray-800 leading-7',
    checkbox: `text-[15px] leading-7 ${block.checked ? 'text-gray-400 line-through' : 'text-gray-800'}`,
    code: 'font-mono text-sm text-emerald-400 leading-relaxed',
    quote: 'text-[15px] text-gray-600 italic leading-7',
  };

  const wrapStyles = {
    code: 'bg-gray-900 rounded-xl px-4 py-3 my-1',
    quote: 'border-r-4 border-indigo-300 pr-4 my-0.5 bg-indigo-50/40 rounded-l-lg py-1',
  }[block.type] || '';

  return (
    <div
      className={`relative group/block flex items-start gap-2 rounded-lg px-1 ${wrapStyles} ${isDragging ? 'opacity-40' : ''} ${isDragOver ? 'border-t-2 border-indigo-400' : ''}`}
      onContextMenu={e => { e.preventDefault(); e.stopPropagation(); onBlockContextMenu(e, block.id); }}
      onDragOver={e => { if (anyDragging) { e.preventDefault(); onDragOver(block.id); } }}
      onDrop={e => { e.preventDefault(); onDrop(block.id); }}
      onDragEnd={onDragEnd}
    >
      {/* Drag handle — outside on the right margin, always occupies space but only visible on hover */}
      <span
        draggable
        onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(block.id); }}
        className="absolute -right-6 top-1 opacity-0 group-hover/block:opacity-100 flex items-center justify-center w-5 h-5 cursor-grab text-gray-400 hover:text-indigo-500 transition-opacity select-none flex-shrink-0"
        title="اسحب لإعادة الترتيب"
      >
        ⠿
      </span>

      {block.type === 'bullet' && (
        <span className="flex-shrink-0 text-indigo-400 font-bold text-lg leading-7 mt-0.5">•</span>
      )}
      {block.type === 'numbered' && (
        <span className="flex-shrink-0 text-gray-400 text-sm font-medium leading-7 mt-0.5 min-w-[1.5rem] text-left">{numberedIndex}.</span>
      )}
      {block.type === 'checkbox' && (
        <input
          type="checkbox"
          checked={block.checked || false}
          onChange={e => onChange(block.id, { checked: e.target.checked })}
          className="flex-shrink-0 mt-[6px] w-4 h-4 rounded accent-indigo-500 cursor-pointer border-gray-300"
        />
      )}
      <div
        ref={setRef}
        contentEditable
        suppressContentEditableWarning
        dir={block.dir || 'rtl'}
        onInput={handleInput}
        onCompositionStart={handleCompositionStart}
        onCompositionEnd={handleCompositionEnd}
        onKeyDown={e => onKeyDown(e, block.id, index)}
        onFocus={() => onFocus(block.id)}
        onPaste={handlePaste}
        data-placeholder={placeholder}
        className={`flex-1 outline-none bg-transparent break-words min-h-[1.75rem] note-block ${typeStyles[block.type] || typeStyles.paragraph}`}
        style={{ caretColor: 'auto', textAlign: block.textAlign || (block.dir === 'ltr' ? 'left' : 'right') }}
      />
    </div>
  );
}

// ─── Main Editor ──────────────────────────────────────────────────────────────

export default function BlockEditor({ note, onUpdate, autoFocusTitle, onTitleFocused }) {
  const [title, setTitle] = useState(note.title || '');
  const [icon, setIcon] = useState(note.icon || '📄');
  const [blocks, setBlocks] = useState(
    Array.isArray(note.content) && note.content.length > 0 ? note.content : [mkBlock()]
  );
  const [focusedId, setFocusedId] = useState(null);
  const [selectedImageId, setSelectedImageId] = useState(null); // for image selection
  const [showEmoji, setShowEmoji] = useState(false);
  const [draggingBlockId, setDraggingBlockId] = useState(null);
  const [dragOverBlockId, setDragOverBlockId] = useState(null);
  const [slash, setSlash] = useState({ visible: false, blockId: null, query: '', anchorRect: null });
  const [contextMenu, setContextMenu] = useState({ visible: false, x: 0, y: 0, blockId: null });
  const [uploadingPaste, setUploadingPaste] = useState(false);

  const refs = useRef({});
  const titleRef = useRef(null);
  const saveTimer = useRef(null);
  const dirty = useRef(false);
  const pending = useRef({ title, blocks, icon, cb: onUpdate });
  const undoStack = useRef([]); // [{blocks, title}]
  const redoStack = useRef([]);

  useEffect(() => { pending.current.cb = onUpdate; }, [onUpdate]);
  useEffect(() => { pending.current = { ...pending.current, title, blocks, icon }; }, [title, blocks, icon]);

  const pushUndo = useCallback((t, b) => {
    undoStack.current.push({ title: t, blocks: b.map(bl => ({ ...bl })) });
    if (undoStack.current.length > 100) undoStack.current.shift();
    redoStack.current = [];
  }, []);

  const save = useCallback((t, b, ic) => {
    dirty.current = true;
    pending.current = { ...pending.current, title: t, blocks: b, icon: ic };
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      dirty.current = false;
      const p = pending.current;
      p.cb?.({ title: p.title, content: p.blocks, icon: p.icon });
    }, 400);
  }, []);

  // Paste image support
  useEffect(() => {
    const handlePasteImage = async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          e.preventDefault();
          const file = item.getAsFile();
          if (!file) continue;
          try {
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            const nb = mkBlock('image', { content: file_url });
            setBlocks(prev => {
              // Insert after currently focused block or at end
              const focusedIdx = prev.findIndex(b => b.id === focusedId);
              const insertIdx = focusedIdx >= 0 ? focusedIdx + 1 : prev.length;
              const next = [...prev];
              next.splice(insertIdx, 0, nb);
              save(title, next, icon);
              return next;
            });
            setTimeout(() => refs.current[nb.id] && refs.current[nb.id].focus?.(), 50);
          } catch {}
          break;
        }
      }
    };
    document.addEventListener('paste', handlePasteImage);
    return () => document.removeEventListener('paste', handlePasteImage);
  }, [focusedId, title, icon, save]);

  const flush = useCallback(() => {
    clearTimeout(saveTimer.current);
    if (dirty.current) {
      dirty.current = false;
      const p = pending.current;
      p.cb?.({ title: p.title, content: p.blocks, icon: p.icon });
    }
  }, []);

  useEffect(() => () => flush(), []);
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [flush]);

  useEffect(() => {
    flush();
    setTitle(note.title || '');
    setIcon(note.icon || '📄');
    setBlocks(Array.isArray(note.content) && note.content.length > 0 ? note.content : [mkBlock()]);
    dirty.current = false;
  }, [note.id]);

  useEffect(() => {
    if (autoFocusTitle && titleRef.current) {
      setTimeout(() => { titleRef.current?.focus(); onTitleFocused?.(); }, 80);
    }
  }, [autoFocusTitle]);

  // ── Operations ────────────────────────────────────────────────────────────

  const updateBlock = useCallback((id, changes) => {
    setBlocks(prev => {
      const next = prev.map(b => b.id === id ? { ...b, ...changes } : b);

      if (changes.content !== undefined) {
        // Get plain text from HTML for slash detection
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = changes.content;
        const val = tempDiv.innerText || '';
        const si = val.lastIndexOf('/');
        if (si !== -1 && (si === 0 || /\s/.test(val[si - 1]))) {
          const query = val.slice(si + 1);
          // Only show if query has no spaces (still typing after /)
          if (!query.includes(' ')) {
            const el = refs.current[id];
            let rect = el?.getBoundingClientRect();
            // fallback: use caret position
            if (!rect || (rect.width === 0 && rect.height === 0)) {
              const sel = window.getSelection();
              if (sel && sel.rangeCount > 0) {
                const range = sel.getRangeAt(0).cloneRange();
                range.collapse(true);
                rect = range.getBoundingClientRect();
              }
            }
            setSlash({ visible: true, blockId: id, query, anchorRect: rect || null });
          } else {
            setSlash(s => (s.visible && s.blockId === id) ? { ...s, visible: false } : s);
          }
        } else {
          setSlash(s => (s.visible && s.blockId === id) ? { ...s, visible: false } : s);
        }
      }

      save(title, next, icon);
      return next;
    });
  }, [title, icon, save]);

  const addBlock = useCallback((afterId, type = 'paragraph', extra = {}) => {
    const nb = mkBlock(type, extra);
    setBlocks(prev => {
      const idx = prev.findIndex(b => b.id === afterId);
      const next = [...prev];
      next.splice(idx + 1, 0, nb);
      save(title, next, icon);
      return next;
    });
    setTimeout(() => refs.current[nb.id]?.focus(), 20);
    return nb.id;
  }, [title, icon, save]);

  const deleteBlock = useCallback((id) => {
    setBlocks(prev => {
      if (prev.length <= 1) return prev;
      // Push to undo stack before deletion
      pushUndo(title, prev);
      const idx = prev.findIndex(b => b.id === id);
      const next = prev.filter(b => b.id !== id);
      save(title, next, icon);
      const target = next[Math.max(0, idx - 1)];
      if (target) {
        setTimeout(() => {
          const el = refs.current[target.id];
          if (!el) return;
          el.focus();
          try {
            const r = document.createRange(), s = window.getSelection();
            r.selectNodeContents(el); r.collapse(false);
            s.removeAllRanges(); s.addRange(r);
          } catch {}
        }, 10);
      }
      return next;
    });
  }, [title, icon, save]);

  // Global keyboard handler for selected image deletion — placed AFTER deleteBlock definition
  useEffect(() => {
    const handleGlobalKey = (e) => {
      if (!selectedImageId) return;
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        deleteBlock(selectedImageId);
        setSelectedImageId(null);
      }
    };
    document.addEventListener('keydown', handleGlobalKey);
    return () => document.removeEventListener('keydown', handleGlobalKey);
  }, [selectedImageId, deleteBlock]);

  const blocksRef = useRef(blocks);
  useEffect(() => { blocksRef.current = blocks; }, [blocks]);

  // ── Cross-block mouse selection ───────────────────────────────────────────
  // We intercept mousedown on the container to allow native cross-contenteditable selection.
  // The trick: temporarily set all .note-block elements to NOT be contentEditable while
  // the mouse button is held, then restore them on mouseup. This lets the browser
  // treat them as normal text nodes and extend selection across them freely.
  const containerRef = useRef(null);
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let isMouseSelecting = false;
    let editableEls = [];

    const onMouseDown = (e) => {
      // Only do cross-block if the mousedown was on text content (not a button/input/etc.)
      const tag = e.target?.tagName?.toLowerCase();
      if (['button', 'input', 'select', 'textarea', 'label', 'span'].includes(tag)) return;
      if (e.target?.closest('[draggable="true"]')) return;
      if (e.target?.closest('button') || e.target?.closest('input')) return;

      isMouseSelecting = true;
      // Collect all editable blocks and temporarily disable contentEditable
      editableEls = Array.from(container.querySelectorAll('[contenteditable="true"]'));
      editableEls.forEach(el => { el.setAttribute('contenteditable', 'false'); });
    };

    const onMouseUp = () => {
      if (!isMouseSelecting) return;
      isMouseSelecting = false;
      // Restore contentEditable — preserve selection
      const sel = window.getSelection();
      let savedRange = null;
      if (sel && sel.rangeCount > 0) {
        savedRange = sel.getRangeAt(0).cloneRange();
      }
      editableEls.forEach(el => { el.setAttribute('contenteditable', 'true'); });
      // Re-apply selection after restoring editability
      if (savedRange) {
        try {
          sel.removeAllRanges();
          sel.addRange(savedRange);
        } catch {}
      }
      editableEls = [];
    };

    container.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    return () => {
      container.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
    };
  }, []);

  const handleKeyDown = useCallback((e, blockId, index) => {
    const ctrl = e.ctrlKey || e.metaKey;
    const code = e.code; // Use e.code — works regardless of keyboard language (Arabic/English)

    // Let browser handle Shift+arrow WITHIN a block natively
    // But allow cross-block Shift+Arrow (ArrowUp/Down) to fall through to our handler below
    if (e.shiftKey && !ctrl && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;

    // ── Ctrl/Cmd shortcuts (use e.code to support Arabic keyboard) ──
    if (ctrl) {
      // Ctrl+A: select all blocks — store full text for copy
      if (code === 'KeyA') {
        e.preventDefault();
        const currentBlocks = blocksRef.current;
        const allBlockEls = currentBlocks.map(b => refs.current[b.id]).filter(Boolean);
        if (allBlockEls.length === 0) return;
        // Extract clean plain text from block data (strip HTML tags)
        const stripHtml = (html) => {
          if (!html) return '';
          const tmp = document.createElement('div');
          tmp.innerHTML = html;
          return tmp.innerText || tmp.textContent || '';
        };
        window.__notesAllBlocksText = currentBlocks.map(b => stripHtml(b.content)).join('\n');
        try {
          const sel = window.getSelection();
          const range = document.createRange();
          const first = allBlockEls[0];
          const last = allBlockEls[allBlockEls.length - 1];
          const firstNode = first.firstChild || first;
          const lastNode = last.lastChild || last;
          range.setStart(firstNode, 0);
          range.setEnd(lastNode, lastNode.nodeType === Node.TEXT_NODE ? lastNode.textContent.length : lastNode.childNodes.length);
          sel.removeAllRanges();
          sel.addRange(range);
        } catch {}
        return;
      }

      // Ctrl+Z: custom undo for multi-block operations
      if (code === 'KeyZ') {
        if (undoStack.current.length > 0) {
          const snapshot = undoStack.current.pop();
          redoStack.current.push({ title, blocks: blocksRef.current.map(bl => ({ ...bl })) });
          setTitle(snapshot.title);
          setBlocks(snapshot.blocks);
          save(snapshot.title, snapshot.blocks, icon);
          // Sync DOM
          setTimeout(() => {
            snapshot.blocks.forEach(b => {
              const el = refs.current[b.id];
              if (el) el.innerHTML = b.content || '';
            });
          }, 20);
          e.preventDefault();
          return;
        }
        // fallback to browser undo for single-block edits
        return;
      }

      // Ctrl+Y: custom redo
      if (code === 'KeyY') {
        if (redoStack.current.length > 0) {
          const snapshot = redoStack.current.pop();
          undoStack.current.push({ title, blocks: blocksRef.current.map(bl => ({ ...bl })) });
          setTitle(snapshot.title);
          setBlocks(snapshot.blocks);
          save(snapshot.title, snapshot.blocks, icon);
          setTimeout(() => {
            snapshot.blocks.forEach(b => {
              const el = refs.current[b.id];
              if (el) el.innerHTML = b.content || '';
            });
          }, 20);
          e.preventDefault();
          return;
        }
        return;
      }

      // Ctrl+X or Ctrl+C: if selection spans multiple blocks, handle manually
      if (code === 'KeyX' || code === 'KeyC') {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) {
          const currentBlocks = blocksRef.current;
          const allBlockEls = currentBlocks.map(b => refs.current[b.id]).filter(Boolean);

          const anchorBlock = allBlockEls.find(el => el.contains(sel.anchorNode) || el === sel.anchorNode);
          const focusBlock = allBlockEls.find(el => el.contains(sel.focusNode) || el === sel.focusNode);
          const isMultiBlock = anchorBlock && focusBlock && anchorBlock !== focusBlock;

          // Only handle as "all blocks selected" if Ctrl+A was explicitly used
          const isAllBlocksSelected = window.__notesAllBlocksText != null;

          if (isAllBlocksSelected) {
            e.preventDefault();
            const selectedText = window.__notesAllBlocksText || '';
            navigator.clipboard.writeText(selectedText).catch(() => {});
            window.__notesAllBlocksText = null;
            if (code === 'KeyX') {
              pushUndo(title, currentBlocks);
              const nb = mkBlock('paragraph');
              setBlocks([nb]);
              save(title, [nb], icon);
              setTimeout(() => { refs.current[nb.id]?.focus(); }, 20);
            }
            return;
          }

          if (isMultiBlock) {
            e.preventDefault();
            const selectedText = sel.toString();
            navigator.clipboard.writeText(selectedText).catch(() => {});
            if (code === 'KeyX') {
              // قص النص المحدد فقط من البلوكين — لا نمسح كل البلوكات
              const anchorIdx = currentBlocks.findIndex(b => refs.current[b.id] === anchorBlock);
              const focusIdx = currentBlocks.findIndex(b => refs.current[b.id] === focusBlock);
              const startIdx = Math.min(anchorIdx, focusIdx);
              const endIdx = Math.max(anchorIdx, focusIdx);
              pushUndo(title, currentBlocks);
              const nb = mkBlock('paragraph', { content: '' });
              const next = [
                ...currentBlocks.slice(0, startIdx),
                nb,
                ...currentBlocks.slice(endIdx + 1),
              ];
              setBlocks(next);
              save(title, next, icon);
              setTimeout(() => { refs.current[nb.id]?.focus(); }, 20);
            }
            return;
          }
        }
      }

      // Let browser handle Ctrl+C, Ctrl+X, Ctrl+V, Ctrl+Z, Ctrl+Y, etc.
      return;
    }

    // ── Any printable key or Backspace/Delete with cross-block selection → clear selected blocks only ──
    const getCrossBlockInfo = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return null;
      const currentBlocks = blocksRef.current;
      const allBlockEls = currentBlocks.map(b => refs.current[b.id]).filter(Boolean);
      const anchorBlock = allBlockEls.find(el => el.contains(sel.anchorNode) || el === sel.anchorNode);
      const focusBlock = allBlockEls.find(el => el.contains(sel.focusNode) || el === sel.focusNode);
      // يجب أن يكون الـ anchor والـ focus في بلوكين مختلفين وكلاهما معروف
      if (!anchorBlock || !focusBlock || anchorBlock === focusBlock) return null;
      return { sel, anchorBlock, focusBlock };
    };

    const crossInfo = getCrossBlockInfo();
    if (crossInfo) {
      const isPrintable = e.key.length === 1 && !ctrl && !e.altKey;
      const isDelete = e.key === 'Backspace' || e.key === 'Delete';
      if (isPrintable || isDelete) {
        e.preventDefault();
        const { anchorBlock, focusBlock } = crossInfo;
        const currentBlocks = blocksRef.current;
        const anchorIdx = currentBlocks.findIndex(b => refs.current[b.id] === anchorBlock);
        const focusIdx = currentBlocks.findIndex(b => refs.current[b.id] === focusBlock);
        const startIdx = Math.min(anchorIdx, focusIdx);
        const endIdx = Math.max(anchorIdx, focusIdx);
        pushUndo(title, currentBlocks);
        // Keep blocks outside the selection, replace selected range with one new block
        const nb = mkBlock('paragraph', { content: isPrintable ? e.key : '' });
        const next = [
          ...currentBlocks.slice(0, startIdx),
          nb,
          ...currentBlocks.slice(endIdx + 1),
        ];
        setBlocks(next);
        save(title, next, icon);
        setTimeout(() => {
          const el = refs.current[nb.id];
          if (!el) return;
          el.focus();
          try {
            const r = document.createRange(), s = window.getSelection();
            r.selectNodeContents(el); r.collapse(false);
            s.removeAllRanges(); s.addRange(r);
          } catch {}
        }, 20);
        return;
      }
    }

    const currentBlocks = blocksRef.current;
    const block = currentBlocks.find(b => b.id === blockId);
    if (!block) return;

    // Handle image/divider/excel/toggle blocks with Backspace or Delete
    if ((e.key === 'Backspace' || e.key === 'Delete') && (block.type === 'image' || block.type === 'divider' || block.type === 'excel' || block.type === 'video')) {
      e.preventDefault();
      deleteBlock(blockId);
      return;
    }

    if (e.key === 'Enter') {
      if (slash.visible) return;
      e.preventDefault();
      const text = e.currentTarget?.innerText || '';
      if (text.trim() === '' && ['bullet', 'numbered', 'checkbox'].includes(block.type)) {
        updateBlock(blockId, { type: 'paragraph', content: '' });
        if (refs.current[blockId]) refs.current[blockId].innerHTML = '';
        return;
      }
      const newType = ['h1','h2','h3'].includes(block.type) ? 'paragraph' : block.type;
      addBlock(blockId, newType);
    } else if (e.key === 'Backspace') {
      const text = (e.currentTarget?.innerText || '').replace(/\n$/, '');
      if (text === '') {
        e.preventDefault();
        if (block.type !== 'paragraph') updateBlock(blockId, { type: 'paragraph' });
        else deleteBlock(blockId);
      }
    } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !slash.visible) {
      const isUp = e.key === 'ArrowUp';
      const targetIndex = isUp ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= currentBlocks.length) return;

      if (e.shiftKey) {
        // Shift+Arrow: extend selection into adjacent block
        e.preventDefault();
        const sel = window.getSelection();
        if (!sel) return;

        const targetBlockId = currentBlocks[targetIndex].id;
        const targetEl = refs.current[targetBlockId];
        if (!targetEl) return;

        // Get the anchor (selection start) — preserve it
        const anchorNode = sel.anchorNode;
        const anchorOffset = sel.anchorOffset;

        // Temporarily disable contentEditable on all blocks so we can extend selection freely
        const allEls = currentBlocks.map(b => refs.current[b.id]).filter(Boolean);
        allEls.forEach(el => el.setAttribute('contenteditable', 'false'));

        // Extend selection to start or end of target block
        try {
          const range = document.createRange();
          if (anchorNode) {
            range.setStart(anchorNode, anchorOffset);
          }
          const targetNode = isUp
            ? (targetEl.firstChild || targetEl)
            : (targetEl.lastChild || targetEl);
          const targetOffset = isUp
            ? 0
            : (targetNode.nodeType === Node.TEXT_NODE ? targetNode.textContent.length : targetNode.childNodes?.length || 0);
          range.setEnd(targetNode, targetOffset);
          sel.removeAllRanges();
          sel.addRange(range);
        } catch {}

        // Restore contentEditable
        allEls.forEach(el => el.setAttribute('contenteditable', 'true'));

        // Keep focus on current block so keyboard events keep coming here
        return;
      } else {
        e.preventDefault();
        refs.current[currentBlocks[targetIndex].id]?.focus();
      }
    }
  }, [slash.visible, addBlock, deleteBlock, updateBlock, pushUndo, title, icon, save]);

  const handleSlashSelect = useCallback((type) => {
    const { blockId } = slash;
    setSlash({ visible: false, blockId: null, query: '', anchorRect: null });
    if (!blockId) return;

    // First update the DOM directly to remove the slash+query text
    const el = refs.current[blockId];
    if (el) {
      // Strip slash+query from innerHTML (text node level)
      const currentHtml = el.innerHTML || '';
      // Find last '/' in text content and remove from that position
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = currentHtml;
      const currentText = tempDiv.innerText || '';
      const slashPos = currentText.lastIndexOf('/');
      const cleanText = slashPos !== -1 ? currentText.slice(0, slashPos) : currentText;
      el.innerText = cleanText;
    }

    if (type === 'divider') {
      setBlocks(prev => {
        const next = prev.map(b => {
          if (b.id !== blockId) return b;
          const tempDiv = document.createElement('div');
          tempDiv.innerHTML = b.content;
          const text = tempDiv.innerText || '';
          const slashPos = text.lastIndexOf('/');
          const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
          return { ...b, type: 'divider', content: clean };
        });
        save(title, next, icon);
        return next;
      });
      setTimeout(() => addBlock(blockId, 'paragraph'), 10);
      return;
    }

    if (type === 'toggle') {
      setBlocks(prev => {
        const next = prev.map(b => {
          if (b.id !== blockId) return b;
          const tempDiv = document.createElement('div');
          tempDiv.innerHTML = b.content;
          const text = tempDiv.innerText || '';
          const slashPos = text.lastIndexOf('/');
          const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
          return { ...b, type: 'toggle', content: clean, toggleOpen: true, innerBlocks: [mkBlock('paragraph')] };
        });
        save(title, next, icon);
        return next;
      });
      // Focus the toggle header — retry until the ref is registered
      const focusToggleHeader = (attempt = 0) => {
        const el = refs.current[blockId];
        if (el) {
          el.focus();
          try {
            const r = document.createRange(), s = window.getSelection();
            r.selectNodeContents(el); r.collapse(false);
            s.removeAllRanges(); s.addRange(r);
          } catch {}
        } else if (attempt < 15) {
          setTimeout(() => focusToggleHeader(attempt + 1), 20);
        }
      };
      setTimeout(() => focusToggleHeader(), 20);
      return;
    }

    setBlocks(prev => {
      const next = prev.map(b => {
        if (b.id !== blockId) return b;
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = b.content;
        const text = tempDiv.innerText || '';
        const slashPos = text.lastIndexOf('/');
        const clean = slashPos !== -1 ? text.slice(0, slashPos) : text;
        return { ...b, type, content: clean };
      });
      save(title, next, icon);
      return next;
    });

    setTimeout(() => {
      const el = refs.current[blockId];
      if (el) {
        el.focus();
        // Move cursor to end
        try {
          const range = document.createRange();
          const sel = window.getSelection();
          range.selectNodeContents(el);
          range.collapse(false);
          sel.removeAllRanges();
          sel.addRange(range);
        } catch {}
      }
    }, 20);
  }, [slash, title, icon, addBlock, save]);

  const handleImageUpload = async (blockId, file) => {
    if (!file) return;
    try {
      const { file_url } = await base44.integrations.Core.UploadFile({ file });
      updateBlock(blockId, { content: file_url });
    } catch {}
  };

  // ── Block Drag & Drop ─────────────────────────────────────────────────────
  const isDraggingRef = useRef(false);

  const handleBlockDragStart = useCallback((blockId) => {
    isDraggingRef.current = true;
    setDraggingBlockId(blockId);
  }, []);

  const handleBlockDragOver = useCallback((blockId) => {
    if (!isDraggingRef.current) return;
    setDragOverBlockId(blockId);
  }, []);

  const handleBlockDrop = useCallback((targetBlockId) => {
    isDraggingRef.current = false;
    setDraggingBlockId(null);
    setDragOverBlockId(null);
    if (!draggingBlockId || draggingBlockId === targetBlockId) return;
    setBlocks(prev => {
      const dragIdx = prev.findIndex(b => b.id === draggingBlockId);
      const targetIdx = prev.findIndex(b => b.id === targetBlockId);
      if (dragIdx === -1 || targetIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(dragIdx, 1);
      const insertAt = dragIdx < targetIdx ? targetIdx : targetIdx;
      next.splice(insertAt, 0, moved);
      save(title, next, icon);
      return next;
    });
  }, [draggingBlockId, title, icon, save]);

  const handleBlockDragEnd = useCallback(() => {
    isDraggingRef.current = false;
    setDraggingBlockId(null);
    setDragOverBlockId(null);
  }, []);

  // ── Context Menu ──────────────────────────────────────────────────────────
  const handleContextMenu = (e) => {
    // Only fires on editor background (not blocks — blocks handle their own)
    e.preventDefault();
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, blockId: focusedId });
  };

  const handleBlockContextMenu = useCallback((e, blockId) => {
    setContextMenu({ visible: true, x: e.clientX, y: e.clientY, blockId });
    setFocusedId(blockId);
    // Focus the block element
    setTimeout(() => refs.current[blockId]?.focus(), 0);
  }, []);

  const closeContextMenu = () => setContextMenu({ visible: false, x: 0, y: 0, blockId: null });

  // ── Block Formatting ──────────────────────────────────────────────────────
  const selectAllInBlock = (el) => {
    if (!el) return;
    el.focus();
    const sel = window.getSelection();
    if (!sel) return;
    // Only select all if nothing is currently selected in this block
    const hasSelection = sel && !sel.isCollapsed && el.contains(sel.anchorNode);
    if (!hasSelection) {
      const range = document.createRange();
      range.selectNodeContents(el);
      sel.removeAllRanges();
      sel.addRange(range);
    }
  };

  const applyFormat = useCallback((cmd) => {
    closeContextMenu();
    const blockId = contextMenu.blockId;
    const el = refs.current[blockId];
    if (el) { selectAllInBlock(el); document.execCommand(cmd, false, null); }
  }, [contextMenu.blockId]);

  const applyTextColor = useCallback((color) => {
    closeContextMenu();
    const blockId = contextMenu.blockId;
    const el = refs.current[blockId];
    if (el) { selectAllInBlock(el); document.execCommand('foreColor', false, color); }
  }, [contextMenu.blockId]);

  const applyDirection = useCallback((dir) => {
    closeContextMenu();
    const blockId = contextMenu.blockId;
    setBlocks(prev => {
      const next = prev.map(b => b.id === blockId ? { ...b, dir } : b);
      save(title, next, icon);
      return next;
    });
  }, [contextMenu.blockId, title, icon, save]);

  const applyAlign = useCallback((align) => {
    closeContextMenu();
    const blockId = contextMenu.blockId;
    setBlocks(prev => {
      const next = prev.map(b => b.id === blockId ? { ...b, textAlign: align } : b);
      save(title, next, icon);
      return next;
    });
  }, [contextMenu.blockId, title, icon, save]);

  const changeBlockType = useCallback((type) => {
    closeContextMenu();
    const blockId = contextMenu.blockId;
    setBlocks(prev => {
      const next = prev.map(b => b.id === blockId ? { ...b, type } : b);
      save(title, next, icon);
      return next;
    });
  }, [contextMenu.blockId, title, icon, save]);

  const deleteContextBlock = useCallback(() => {
    closeContextMenu();
    const blockId = contextMenu.blockId;
    if (blockId) deleteBlock(blockId);
  }, [contextMenu.blockId, deleteBlock]);

  const handlePasteImageFromClipboard = async () => {
    closeContextMenu();
    try {
      setUploadingPaste(true);
      const clipboardItems = await navigator.clipboard.read();
      for (const item of clipboardItems) {
        for (const type of item.types) {
          if (type.startsWith('image/')) {
            const blob = await item.getType(type);
            const file = new File([blob], 'pasted-image.png', { type });
            const { file_url } = await base44.integrations.Core.UploadFile({ file });
            const nb = mkBlock('image', { content: file_url });
            setBlocks(prev => {
              const focusedIdx = prev.findIndex(b => b.id === focusedId);
              const insertIdx = focusedIdx >= 0 ? focusedIdx + 1 : prev.length;
              const next = [...prev];
              next.splice(insertIdx, 0, nb);
              save(title, next, icon);
              return next;
            });
            return;
          }
        }
        // fallback: try text/plain for image URL
        if (item.types.includes('text/plain')) {
          const blob = await item.getType('text/plain');
          const text = await blob.text();
          if (text.match(/^https?:\/\/.+\.(png|jpg|jpeg|gif|webp|svg)/i)) {
            const nb = mkBlock('image', { content: text.trim() });
            setBlocks(prev => {
              const focusedIdx = prev.findIndex(b => b.id === focusedId);
              const insertIdx = focusedIdx >= 0 ? focusedIdx + 1 : prev.length;
              const next = [...prev];
              next.splice(insertIdx, 0, nb);
              save(title, next, icon);
              return next;
            });
            return;
          }
        }
      }
    } catch {
      // If clipboard API fails, show file picker
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
          const { file_url } = await base44.integrations.Core.UploadFile({ file });
          const nb = mkBlock('image', { content: file_url });
          setBlocks(prev => {
            const focusedIdx = prev.findIndex(b => b.id === focusedId);
            const insertIdx = focusedIdx >= 0 ? focusedIdx + 1 : prev.length;
            const next = [...prev];
            next.splice(insertIdx, 0, nb);
            save(title, next, icon);
            return next;
          });
        } catch {}
      };
      input.click();
    } finally {
      setUploadingPaste(false);
    }
  };

  const handlePasteText = async () => {
    closeContextMenu();
    try {
      const text = await navigator.clipboard.readText();
      document.execCommand('insertText', false, text);
    } catch {}
  };

  const handleCopy = () => {
    closeContextMenu();
    // If focused block is an image, copy its URL
    const focusedBlock = blocks.find(b => b.id === focusedId);
    if (focusedBlock?.type === 'image' && focusedBlock.content) {
      navigator.clipboard.writeText(focusedBlock.content).catch(() => {});
    } else {
      document.execCommand('copy');
    }
  };

  const handleCut = () => {
    closeContextMenu();
    const activeId = focusedId || selectedImageId;
    const focusedBlock = blocksRef.current.find(b => b.id === activeId);
    if (focusedBlock?.type === 'image' || focusedBlock?.type === 'divider') {
      if (focusedBlock.content) {
        navigator.clipboard.writeText(focusedBlock.content).catch(() => {});
      }
      deleteBlock(activeId);
      setSelectedImageId(null);
    } else {
      document.execCommand('cut');
    }
  };

  const handleUndo = () => {
    closeContextMenu();
    document.execCommand('undo');
  };

  const handleRedo = () => {
    closeContextMenu();
    document.execCommand('redo');
  };

  let numCounter = 0;

  return (
    <div
      className="min-h-full bg-white"
      dir="rtl"
      onClick={() => { setShowEmoji(false); closeContextMenu(); setSelectedImageId(null); }}
      onContextMenu={handleContextMenu}
    >
      <style>{`
        .note-block {
          unicode-bidi: plaintext;
          position: relative;
          white-space: pre-wrap;
          word-break: break-word;
          user-select: text !important;
          -webkit-user-select: text !important;
          cursor: text;
        }
        .note-block:empty::before {
          content: attr(data-placeholder);
          color: #c0c0c0;
          pointer-events: none;
          white-space: nowrap;
          user-select: none;
          -webkit-user-select: none;
        }
        /* Allow cross-block text selection */
        .blocks-container {
          user-select: text !important;
          -webkit-user-select: text !important;
        }
        .blocks-container * {
          user-select: text !important;
          -webkit-user-select: text !important;
        }
        /* Drag handles are not selectable */
        .blocks-container [draggable="true"] {
          user-select: none !important;
          -webkit-user-select: none !important;
        }
      `}</style>

      <SlashMenu
        visible={slash.visible}
        query={slash.query}
        anchorRect={slash.anchorRect}
        onSelect={handleSlashSelect}
        onClose={() => setSlash(s => ({ ...s, visible: false }))}
      />

      {/* Context Menu */}
      {contextMenu.visible && (
        <>
          <div className="fixed inset-0 z-40" onClick={closeContextMenu} onContextMenu={e => { e.preventDefault(); closeContextMenu(); }} />
          <BlockContextMenu
            x={contextMenu.x}
            y={contextMenu.y}
            block={blocks.find(b => b.id === contextMenu.blockId)}
            onClose={closeContextMenu}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onCut={handleCut}
            onCopy={handleCopy}
            onPasteText={handlePasteText}
            onPasteImage={handlePasteImageFromClipboard}
            uploadingPaste={uploadingPaste}
            onFormat={applyFormat}
            onTextColor={applyTextColor}
            onDirection={applyDirection}
            onAlign={applyAlign}
            onChangeType={changeBlockType}
            onDelete={deleteContextBlock}
          />
        </>
      )}

      {/* Upload overlay */}
      {uploadingPaste && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/20 backdrop-blur-sm">
          <div className="bg-white rounded-2xl px-8 py-6 shadow-2xl flex items-center gap-3">
            <div className="w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            <span className="text-sm font-medium text-gray-700">جاري رفع الصورة...</span>
          </div>
        </div>
      )}

      {/* Editor content */}
      <div className="w-full px-4 pt-12 pb-32">

        {/* Icon + Title row */}
        <div className="flex items-center gap-3 mb-8" dir="rtl" onClick={e => e.stopPropagation()}>
          {/* Icon */}
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowEmoji(v => !v)}
              className="leading-none hover:scale-110 transition-transform rounded-2xl p-1 hover:bg-gray-100"
              title="تغيير الأيقونة"
            >
              {icon && icon.startsWith('img:')
                ? <img src={icon.replace('img:', '')} alt="" className="w-12 h-12 object-cover rounded-xl border border-gray-200" />
                : icon && icon.startsWith('🏳️:')
                ? <img src={`https://flagcdn.com/w80/${icon.replace('🏳️:','')}.png`} alt="" className="w-12 h-8 object-cover rounded-lg" />
                : <span className="text-4xl">{icon}</span>}
            </button>
            {showEmoji && (
              <EmojiPicker
                current={icon}
                onChange={e => { setIcon(e); save(title, blocks, e); }}
                onClose={() => setShowEmoji(false)}
              />
            )}
          </div>

          {/* Title */}
          <textarea
            ref={titleRef}
            value={title}
            onChange={e => { setTitle(e.target.value); save(e.target.value, blocks, icon); }}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); refs.current[blocks[0]?.id]?.focus(); } }}
            onInput={e => { e.target.style.height = 'auto'; e.target.style.height = e.target.scrollHeight + 'px'; }}
            placeholder="بدون عنوان"
            rows={1}
            dir="rtl"
            style={{ direction: 'rtl', textAlign: 'right', resize: 'none' }}
            className="flex-1 text-[2.4rem] font-bold text-gray-900 outline-none bg-transparent leading-tight placeholder-gray-200 overflow-hidden text-right"
          />
        </div>

        {/* Blocks */}
        <div ref={containerRef} className="space-y-0.5 pr-8 blocks-container">
          {blocks.map((block, index) => {
            if (block.type === 'numbered') numCounter++;
            else numCounter = 0;
            if (block.type === 'toggle') {
              return (
                <ToggleBlockComponent
                  key={block.id}
                  block={block}
                  isFocused={focusedId === block.id}
                  onFocus={setFocusedId}
                  onChange={updateBlock}
                  onKeyDown={handleKeyDown}
                  blockRef={el => { if (el) refs.current[block.id] = el; }}
                  onDragStart={handleBlockDragStart}
                  onDragOver={handleBlockDragOver}
                  onDrop={handleBlockDrop}
                  onDragEnd={handleBlockDragEnd}
                  isDragging={draggingBlockId === block.id}
                  isDragOver={dragOverBlockId === block.id}
                  anyDragging={!!draggingBlockId}
                  onAddAfter={() => addBlock(block.id, 'paragraph')}
                />
              );
            }
            if (block.type === 'excel') {
              return (
                <ExcelBlock
                  key={block.id}
                  block={block}
                  isFocused={focusedId === block.id}
                  onFocus={setFocusedId}
                  onChange={updateBlock}
                  onDragStart={handleBlockDragStart}
                  onDragOver={handleBlockDragOver}
                  onDrop={handleBlockDrop}
                  onDragEnd={handleBlockDragEnd}
                  isDragging={draggingBlockId === block.id}
                  isDragOver={dragOverBlockId === block.id}
                />
              );
            }
            if (block.type === 'video') {
              return (
                <VideoBlock
                  key={block.id}
                  block={block}
                  isFocused={focusedId === block.id}
                  onFocus={setFocusedId}
                  onChange={updateBlock}
                  onDragStart={handleBlockDragStart}
                  onDragOver={handleBlockDragOver}
                  onDrop={handleBlockDrop}
                  onDragEnd={handleBlockDragEnd}
                  isDragging={draggingBlockId === block.id}
                  isDragOver={dragOverBlockId === block.id}
                  anyDragging={!!draggingBlockId}
                />
              );
            }
            return (
              <Block
                key={block.id}
                block={block}
                index={index}
                numberedIndex={numCounter}
                isFocused={focusedId === block.id}
                isOnly={blocks.length === 1}
                onFocus={(id) => {
                  setFocusedId(id);
                  const b = blocksRef.current.find(bl => bl.id === id);
                  if (b?.type === 'image') setSelectedImageId(id);
                  else setSelectedImageId(null);
                }}
                onChange={updateBlock}
                onKeyDown={handleKeyDown}
                blockRef={el => { if (el) refs.current[block.id] = el; }}
                onImageUpload={handleImageUpload}
                onBlockContextMenu={handleBlockContextMenu}
                onDragStart={handleBlockDragStart}
                onDragOver={handleBlockDragOver}
                onDrop={handleBlockDrop}
                onDragEnd={handleBlockDragEnd}
                isDragging={draggingBlockId === block.id}
                isDragOver={dragOverBlockId === block.id}
                anyDragging={!!draggingBlockId}
              />
            );
          })}
        </div>

        {/* Clickable bottom area - adds new paragraph block if last block is image/divider/toggle */}
        <div className="mt-2 py-20 cursor-text" onClick={() => {
          const last = blocks[blocks.length - 1];
          if (!last) return;
          if (['image', 'divider', 'video', 'excel', 'toggle'].includes(last.type)) {
            // Add new paragraph block after last block
            const nb = mkBlock('paragraph');
            setBlocks(prev => {
              const next = [...prev, nb];
              save(title, next, icon);
              return next;
            });
            setTimeout(() => refs.current[nb.id]?.focus(), 30);
          } else {
            refs.current[last.id]?.focus();
            // Move cursor to end
            setTimeout(() => {
              const el = refs.current[last.id];
              if (!el) return;
              try {
                const r = document.createRange(), s = window.getSelection();
                r.selectNodeContents(el); r.collapse(false);
                s.removeAllRanges(); s.addRange(r);
              } catch {}
            }, 30);
          }
        }} />
      </div>
    </div>
  );
}