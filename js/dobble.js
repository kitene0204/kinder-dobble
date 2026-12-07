/**
 * js/dobble.js
 * 도블(Dobble / Spot It!)의 핵심 수학 원리인 사영평면 PG(2, n)을 이용해
 * "어떤 두 카드를 뽑아도 공통 그림이 정확히 1개만 존재"하는 카드 덱을 만들어 주는 모듈입니다.
 * 또한 원형 카드 안에서 그림들이 서로 겹치지 않게 예쁘게 배치하는 좌표도 계산합니다.
 */

/**
 * 배열을 무작위로 골고루 섞어주는 함수 (피셔-예이츠 셔플)
 */
export function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 소수 차수 n(3, 5, 7)을 받아 도블 카드 인덱스 배열을 생성합니다.
 * - n = 3 -> 카드당 그림 4개, 총 13장 (필요한 그림 13종)
 * - n = 5 -> 카드당 그림 6개, 총 31장 (필요한 그림 31종)
 * - n = 7 -> 카드당 그림 8개, 총 57장 (필요한 그림 57종)
 * @param {number} order 소수(3, 5, 7 중 하나)
 * @returns {number[][]} 각 카드가 담고 있는 심볼 번호(0 ~ N-1) 배열
 */
export function generateDobbleDeck(order) {
  const n = order;
  const cards = [];

  // 1) 첫 번째 그룹 (n + 1장): 무한점 0을 포함하는 직선들
  for (let i = 0; i <= n; i += 1) {
    const card = [0];
    for (let j = 0; j < n; j += 1) {
      card.push(1 + i * n + j);
    }
    cards.push(card);
  }

  // 2) 두 번째 그룹 (n × n장): 유한 평면 위의 기울기별 직선들
  for (let i = 0; i < n; i += 1) {
    for (let j = 0; j < n; j += 1) {
      const card = [1 + i];
      for (let k = 0; k < n; k += 1) {
        const val = 1 + n + n * k + ((i * k + j) % n);
        card.push(val);
      }
      cards.push(card);
    }
  }

  return cards;
}

/**
 * 두 카드 배열에서 공통으로 들어 있는 심볼 ID 하나를 찾아 반환합니다.
 * (도블 규칙상 항상 정확히 1개만 존재합니다.)
 */
export function findSharedSymbolId(cardA, cardB) {
  const setB = new Set(cardB.map((item) => item.id));
  const found = cardA.find((item) => setB.has(item.id));
  return found ? found.id : null;
}

/**
 * 원형 카드 내부에서 그림들이 겹치거나 테두리 밖으로 잘리지 않는
 * 안전한 백분율(%) 중심 좌표와 버튼·이모지·글자 크기를 돌려줍니다.
 * @param {number} count 한 카드에 들어갈 그림 수 (4 | 6 | 8)
 */
export function getSlotLayout(count) {
  if (count === 4) {
    // 4개: 정원 안에 4방 균형 배치 (약간의 반경 차이로 생동감 부여)
    const slots = [
      { x: 32, y: 31 },
      { x: 68, y: 33 },
      { x: 31, y: 69 },
      { x: 67, y: 68 }
    ];
    return {
      slots,
      btnSize: '28cqw',
      emojiSize: '13.5cqw',
      labelSize: '3.9cqw'
    };
  }

  if (count === 6) {
    // 6개: 가운데 1개 + 바깥 오각형 5개
    const slots = [{ x: 50, y: 50 }];
    const radius = 30.5;
    for (let i = 0; i < 5; i += 1) {
      const angle = ((Math.PI * 2) / 5) * i - Math.PI / 2;
      slots.push({
        x: Number((50 + Math.cos(angle) * radius).toFixed(2)),
        y: Number((50 + Math.sin(angle) * radius).toFixed(2))
      });
    }
    return {
      slots,
      btnSize: '23.5cqw',
      emojiSize: '11cqw',
      labelSize: '3.4cqw'
    };
  }

  // 8개: 가운데 1개 + 바깥 칠각형 7개
  const slots = [{ x: 50, y: 50 }];
  const radius = 32.5;
  for (let i = 0; i < 7; i += 1) {
    const angle = ((Math.PI * 2) / 7) * i - Math.PI / 2;
    slots.push({
      x: Number((50 + Math.cos(angle) * radius).toFixed(2)),
      y: Number((50 + Math.sin(angle) * radius).toFixed(2))
    });
  }
  return {
    slots,
    btnSize: '20cqw',
    emojiSize: '9.4cqw',
    labelSize: '3.05cqw'
  };
}
