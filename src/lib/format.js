export function formatWon(amount) {
  return `${Number(amount || 0).toLocaleString('ko-KR')}원`;
}

export function formatDateTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  return d.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ORDER_STATUS_META = {
  pending: { label: '입금 대기', badgeClass: 'badge-honey', next: 'confirmed', nextLabel: '입금 확인' },
  confirmed: { label: '결제 완료', badgeClass: 'badge-orchard', next: 'packing', nextLabel: '선별·포장 시작' },
  packing: { label: '선별·포장중', badgeClass: 'badge-orchard', next: 'shipped', nextLabel: '배송 출발' },
  shipped: { label: '배송중', badgeClass: 'badge-orchard', next: 'delivered', nextLabel: '배송 완료' },
  delivered: { label: '배송 완료', badgeClass: 'badge-orchard', next: null, nextLabel: null },
  cancelled: { label: '주문 취소', badgeClass: 'badge-apple', next: null, nextLabel: null },
};

export const PRODUCT_STATUS_LABELS = {
  active: '판매중',
  soldout: '품절',
  hidden: '숨김',
};

export const APPLE_ILLUSTRATION_PRESETS = [
  { label: '부사 (붉은 사과)', url: '/images/apples/fuji.svg' },
  { label: '홍로 (가을 사과)', url: '/images/apples/hongro.svg' },
  { label: '시나노골드 (황금 사과)', url: '/images/apples/sinanogold.svg' },
  { label: '아리수 (주황빛 사과)', url: '/images/apples/arisoo.svg' },
  { label: '감홍 (진홍 프리미엄)', url: '/images/apples/gamhong.svg' },
];

export const CULTIVAR_QUICK_PRESETS = [
  {
    key: '부사',
    label: '부사(후지)',
    name: '청송 꿀부사',
    subtitle: '단단하고 아삭한 식감과 진한 꿀박힘이 매력적인 저장 사과',
    description: '일교차가 큰 산지에서 자라 과육이 치밀하고 오래 보관해도 아삭함이 살아있습니다.',
    imageUrl: '/images/apples/fuji.svg',
    badges: ['고당도', '산지직송'],
    attributes: {
      cultivar: '부사 (후지)',
      origin: '경북 청송',
      sugarBrix: 15.5,
      acidity: '중하',
      texture: '아삭하고 단단한 과육 · 풍부한 과즙',
      harvestWindow: '10월 하순 ~ 익년 3월',
      storageTip: '비닐 팩에 밀봉해 냉장(0~2℃) 보관하세요.',
    },
  },
  {
    key: '홍로',
    label: '홍로',
    name: '문경 햇 홍로',
    subtitle: '신맛이 적어 누구나 편하게 즐기는 달콤하고 부드러운 사과',
    description: '산도가 낮아 아이들과 어르신 간식으로 인기가 높은 가을 대표 품종입니다.',
    imageUrl: '/images/apples/hongro.svg',
    badges: ['저산도', '달콤추천'],
    attributes: {
      cultivar: '홍로',
      origin: '경북 문경',
      sugarBrix: 14.6,
      acidity: '낮음',
      texture: '부드럽고 달콤한 과즙',
      harvestWindow: '9월 초 ~ 10월 중순',
      storageTip: '수령 후 냉장 보관하며 2주 내 드시는 것이 좋습니다.',
    },
  },
  {
    key: '시나노골드',
    label: '시나노골드',
    name: '영주 황금 시나노골드',
    subtitle: '황금빛 과피 속 청량한 산미와 상큼한 향기가 살아있는 사과',
    description: '높은 당도와 상큼한 산도가 어우러져 감칠맛이 뛰어난 황금빛 품종입니다.',
    imageUrl: '/images/apples/sinanogold.svg',
    badges: ['황금사과', '새콤달콤'],
    attributes: {
      cultivar: '시나노골드',
      origin: '경북 영주',
      sugarBrix: 15.2,
      acidity: '중상',
      texture: '탱글하고 아삭한 식감 · 상쾌한 산미',
      harvestWindow: '10월 중순 ~ 12월',
      storageTip: '껍질이 얇아 세척 후 껍질째 드시면 향이 좋습니다.',
    },
  },
  {
    key: '감홍',
    label: '감홍',
    name: '문경 명품 감홍',
    subtitle: '귀하게 재배한 16.5° Brix 이상 초고당도 프리미엄 사과',
    description: '진한 와인빛 과피에 묵직한 꿀맛과 은은한 향을 품은 한정 수확 품종입니다.',
    imageUrl: '/images/apples/gamhong.svg',
    badges: ['한정수량', '프리미엄'],
    attributes: {
      cultivar: '감홍',
      origin: '경북 문경',
      sugarBrix: 16.5,
      acidity: '낮음',
      texture: '묵직하고 조밀한 과육 · 진한 꿀맛',
      harvestWindow: '10월 중순 ~ 11월 중순',
      storageTip: '자연 동녹은 고당도의 징표입니다. 차갑게 냉장 보관 후 드세요.',
    },
  },
];
