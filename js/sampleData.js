// 初回起動用 1LDK サンプル間取りデータ（現在日時からの相対日時で生成）

function daysAgoIso(days, hour = 10) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
}

function makeRectCells(x1, y1, x2, y2) {
  const cells = [];
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      cells.push({ x, y });
    }
  }
  return cells;
}

export function createSampleData() {
  return {
    version: '1.1.0',
    gridConfig: {
      cols: 12,
      rows: 16
    },
    floors: [
      {
        id: 'floor_1',
        name: '1階',
        order: 1
      }
    ],
    rooms: [
      {
        id: 'room_living',
        name: 'リビング',
        color: '#E0F2FE',
        cells: makeRectCells(1, 1, 7, 7)
      },
      {
        id: 'room_kitchen',
        name: 'キッチン',
        color: '#FEF9C3',
        cells: makeRectCells(8, 1, 10, 5)
      },
      {
        id: 'room_bedroom',
        name: '寝室',
        color: '#F3E8FF',
        cells: makeRectCells(1, 8, 5, 13)
      },
      {
        id: 'room_wash',
        name: '洗面所',
        color: '#CCFBF1',
        cells: makeRectCells(6, 8, 8, 10)
      },
      {
        id: 'room_bath',
        name: 'お風呂',
        color: '#DCFCE7',
        cells: makeRectCells(9, 8, 10, 11)
      },
      {
        id: 'room_toilet',
        name: 'トイレ',
        color: '#FFE4E6',
        cells: makeRectCells(6, 11, 8, 12)
      },
      {
        id: 'room_entrance',
        name: '玄関・廊下',
        color: '#F1F5F9',
        cells: [
          ...makeRectCells(8, 6, 10, 7),
          ...makeRectCells(6, 13, 10, 14)
        ]
      }
    ],
    items: [
      {
        id: 'item_table',
        type: 'furniture',
        roomId: 'room_living',
        name: 'ダイニングテーブル',
        icon: 'utensils',
        position: { x: 5, y: 3 }
      },
      {
        id: 'item_sofa',
        type: 'furniture',
        roomId: 'room_living',
        name: 'ソファ',
        icon: 'sofa',
        position: { x: 2, y: 5 }
      },
      {
        id: 'item_ac',
        type: 'furniture',
        roomId: 'room_living',
        name: 'エアコン',
        icon: 'wind',
        position: { x: 2, y: 1 }
      },
      {
        id: 'item_plant',
        type: 'furniture',
        roomId: 'room_living',
        name: '観葉植物',
        icon: 'sprout',
        position: { x: 6, y: 6 }
      },
      {
        id: 'item_sink',
        type: 'furniture',
        roomId: 'room_kitchen',
        name: 'キッチンシンク',
        icon: 'droplets',
        position: { x: 9, y: 2 }
      },
      {
        id: 'item_stove',
        type: 'furniture',
        roomId: 'room_kitchen',
        name: 'コンロ・換気扇',
        icon: 'flame',
        position: { x: 9, y: 4 }
      },
      {
        id: 'item_washer',
        type: 'furniture',
        roomId: 'room_wash',
        name: '洗濯機',
        icon: 'washingMachine',
        position: { x: 7, y: 9 }
      },
      {
        id: 'item_bathtub',
        type: 'furniture',
        roomId: 'room_bath',
        name: '浴槽・排水口',
        icon: 'bath',
        position: { x: 9, y: 9 }
      },
      {
        id: 'item_bed',
        type: 'furniture',
        roomId: 'room_bedroom',
        name: 'ベッド',
        icon: 'bed',
        position: { x: 2, y: 10 }
      },
      {
        id: 'item_haircut',
        type: 'standalone',
        roomId: null,
        name: '散髪',
        icon: 'scissors',
        order: 1
      },
      {
        id: 'item_dental',
        type: 'standalone',
        roomId: null,
        name: '歯の定期検診',
        icon: 'heartPulse',
        order: 2
      },
      {
        id: 'item_car',
        type: 'standalone',
        roomId: null,
        name: '車の洗車',
        icon: 'car',
        order: 3
      }
    ],
    tasks: [
      {
        id: 'task_living_vac',
        targetType: 'room',
        targetId: 'room_living',
        title: '掃除機がけ',
        recommendedSpanDays: 7,
        lastDoneAt: daysAgoIso(2, 11),
        history: [
          { doneAt: daysAgoIso(2, 11), note: 'ソファの下まで実施' },
          { doneAt: daysAgoIso(9, 10), note: '' }
        ]
      },
      {
        id: 'task_living_mop',
        targetType: 'room',
        targetId: 'room_living',
        title: '床拭き（ワイパー）',
        recommendedSpanDays: 14,
        lastDoneAt: daysAgoIso(9, 14),
        history: [
          { doneAt: daysAgoIso(9, 14), note: '' }
        ]
      },
      {
        id: 'task_ac_filter',
        targetType: 'item',
        targetId: 'item_ac',
        title: 'フィルター掃除',
        recommendedSpanDays: 30,
        lastDoneAt: daysAgoIso(34, 16),
        history: [
          { doneAt: daysAgoIso(34, 16), note: 'ホコリ取り＋水洗い' }
        ]
      },
      {
        id: 'task_plant_water',
        targetType: 'item',
        targetId: 'item_plant',
        title: '水やり・葉水',
        recommendedSpanDays: 5,
        lastDoneAt: daysAgoIso(0, 9),
        history: [
          { doneAt: daysAgoIso(0, 9), note: '朝たっぷりあげた' },
          { doneAt: daysAgoIso(5, 9), note: '' }
        ]
      },
      {
        id: 'task_sink_clean',
        targetType: 'item',
        targetId: 'item_sink',
        title: '排水口・シンク磨き',
        recommendedSpanDays: 7,
        lastDoneAt: daysAgoIso(5, 20),
        history: [
          { doneAt: daysAgoIso(5, 20), note: '' }
        ]
      },
      {
        id: 'task_stove_clean',
        targetType: 'item',
        targetId: 'item_stove',
        title: '五徳・油汚れ拭き',
        recommendedSpanDays: 14,
        lastDoneAt: daysAgoIso(11, 18),
        history: [
          { doneAt: daysAgoIso(11, 18), note: '' }
        ]
      },
      {
        id: 'task_washer_tub',
        targetType: 'item',
        targetId: 'item_washer',
        title: '洗濯槽クリーナー',
        recommendedSpanDays: 30,
        lastDoneAt: daysAgoIso(18, 10),
        history: [
          { doneAt: daysAgoIso(18, 10), note: '酸素系漂白剤使用' }
        ]
      },
      {
        id: 'task_bath_clean',
        targetType: 'item',
        targetId: 'item_bathtub',
        title: 'カビ防止・排水口掃除',
        recommendedSpanDays: 7,
        lastDoneAt: daysAgoIso(8, 21),
        history: [
          { doneAt: daysAgoIso(8, 21), note: '' }
        ]
      },
      {
        id: 'task_toilet_clean',
        targetType: 'room',
        targetId: 'room_toilet',
        title: '便器・床の拭き掃除',
        recommendedSpanDays: 7,
        lastDoneAt: daysAgoIso(3, 12),
        history: [
          { doneAt: daysAgoIso(3, 12), note: '' },
          { doneAt: daysAgoIso(10, 12), note: '' }
        ]
      },
      {
        id: 'task_bed_sheets',
        targetType: 'item',
        targetId: 'item_bed',
        title: 'シーツ・枕カバー洗濯',
        recommendedSpanDays: 14,
        lastDoneAt: daysAgoIso(6, 9),
        history: [
          { doneAt: daysAgoIso(6, 9), note: '' }
        ]
      },
      {
        id: 'task_entrance_sweep',
        targetType: 'room',
        targetId: 'room_entrance',
        title: 'たたきの掃き掃除',
        recommendedSpanDays: 14,
        lastDoneAt: daysAgoIso(16, 15),
        history: [
          { doneAt: daysAgoIso(16, 15), note: '' }
        ]
      },
      {
        id: 'task_haircut',
        type: 'standalone',
        targetType: 'item',
        targetId: 'item_haircut',
        title: '美容院でカット',
        recommendedSpanDays: 30,
        lastDoneAt: daysAgoIso(22, 13),
        history: [
          { doneAt: daysAgoIso(22, 13), note: '' }
        ]
      },
      {
        id: 'task_dental',
        targetType: 'item',
        targetId: 'item_dental',
        title: '歯石除去・検診',
        recommendedSpanDays: 90,
        lastDoneAt: daysAgoIso(40, 11),
        history: [
          { doneAt: daysAgoIso(40, 11), note: '異常なし' }
        ]
      },
      {
        id: 'task_car_wash',
        targetType: 'item',
        targetId: 'item_car',
        title: '洗車・車内掃除',
        recommendedSpanDays: null,
        lastDoneAt: daysAgoIso(10, 15),
        history: [
          { doneAt: daysAgoIso(10, 15), note: 'ガソリンスタンドで手洗い' }
        ]
      }
    ]
  };
}
