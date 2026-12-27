// 숨은 그림 10개: 겨울 얼음 놀이 그림(1344×756) 위에 주변 물건처럼 그려 넣음
// at: [가운데 x, y, 회전(도), 크기] · hit: 정답 범위 반지름(px) · box: 그림 자체의 크기(목록 아이콘용) · art: 그림에 넣는 색
export const HIDDEN = [
  { name: '하트', at: [358, 43, -14, 1.05], hit: [27, 26], box: 20,
    art: '<path d="M0 14C-20 1-15-13-6-13-2-13 0-9 0-7 0-9 2-13 6-13 15-13 20 1 0 14z" fill="#fff" fill-opacity=".38" stroke="#A9B4B9" stroke-width="1.3"/>' },
  { name: '열쇠', at: [342, 205, 0, .95], hit: [18, 30], box: 24,
    art: '<path d="M0-21a7.5 7.5 0 0 1 2.4 14.6V19H-2.4v-3h-6v-4.6h6v-3.4h-4.5V3.5h4.5V-6.4A7.5 7.5 0 0 1 0-21zM0-16.5a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" fill="#E9EFF4" fill-rule="evenodd" stroke="#4E5258" stroke-width="1.4" stroke-linejoin="round"/><path d="M1 -4V17" stroke="#C3D0DC" stroke-width="1.5"/>' },
  { name: '양말', at: [56, 168, 8, 1], hit: [26, 27], box: 22,
    art: '<path d="M-7-18H9V-1C9 3 8 5 5 7L-6 15C-11 18-18 15-18 9-18 5-15 4-12 2-8 0-7-2-7-6z" fill="#F1F4F6" stroke="#3E5A4B" stroke-width="1.7" stroke-linejoin="round"/><path d="M-7-12H9" stroke="#3E5A4B" stroke-width="1.3"/><path d="M-13 12C-8 13-4 9 1 5 5 2 6 0 6-5" stroke="#C9D6E6" stroke-width="3.5" fill="none"/>' },
  { name: '종', at: [1263, 197, 10, 1], hit: [25, 26], box: 21,
    art: '<circle cx="0" cy="13.5" r="3.6" fill="#4A6E57" stroke="#2C4438" stroke-width="1.5"/><path d="M0-16C8-16 10-9 10-2 10 5 12 8 15 11H-15C-12 8-10 5-10-2-10-9-8-16 0-16z" fill="#648B69" stroke="#2C4438" stroke-width="1.7" stroke-linejoin="round"/><path d="M-11 6H11" stroke="#2C4438" stroke-width="1.2"/><path d="M-5-3C-5-8-4-11-1-12" stroke="#A9C3A4" stroke-width="2" fill="none"/><circle cx="0" cy="-18" r="2.6" fill="#648B69" stroke="#2C4438" stroke-width="1.4"/>' },
  { name: '숟가락', at: [1062, 130, 43, 1], hit: [27, 27], box: 28,
    art: '<path d="M0-27C5.5-27 7-21 7-17 7-12 4-9.5 2-8.5L2.5 24C2.5 27-2.5 27-2.5 24L-2-8.5C-4-9.5-7-12-7-17-7-21-5.5-27 0-27z" fill="#B3A89D" stroke="#8F8478" stroke-width="1.4"/><path d="M-3-20C-3.5-16-2-13 0-12" stroke="#CFC7BC" stroke-width="1.5" fill="none"/>' },
  { name: '연필', at: [1247, 387.5, 9.5, 1], hit: [34, 20], box: 28,
    art: '<path d="M-26-5H14L27 0 14 5H-26z" fill="#94694D" stroke="#4A3326" stroke-width="1.4" stroke-linejoin="round"/><path d="M14-5L27 0 14 5C12 2 15 1 13-1 15-3 13-4 14-5z" fill="#D9BC98" stroke="#4A3326" stroke-width="1.2"/><path d="M23-1.6L27 0 23 1.6z" fill="#3A2A22"/><path d="M-19-5V5M-16-5V5" stroke="#4A3326" stroke-width="1.2"/><path d="M-15-1.5H12" stroke="#6E4C38" stroke-width="1.2"/>' },
  { name: '물고기', at: [800, 688, -14, 1], hit: [38, 24], box: 31,
    art: '<g fill="#fff" fill-opacity=".1" stroke="#fff" stroke-opacity=".82" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M-14 0C-6-14 16-14 28 0 16 14-6 14-14 0L-28-10C-25-3-25 3-28 10z"/><path d="M14-9C10-3 10 3 14 9" fill="none"/><path d="M1-3C-1-1-1 1 1 3M7-3C5-1 5 1 7 3" fill="none"/><circle cx="20" cy="-2" r="1.2"/></g>' },
  { name: '바나나', at: [986, 634, 14, 1], hit: [28, 23], box: 24,
    art: '<path d="M-21-9C-15 3 5 8 18-4L21-7 23-4C19 13-15 17-24-6z" fill="#EDC555" stroke="#4A3A25" stroke-width="1.7" stroke-linejoin="round"/><path d="M-20-6C-13 7 8 10 20-3" stroke="#C99A36" stroke-width="1.3" fill="none"/><path d="M-21-9l-3 3-2.5-3 3-2.5zM18-4l3-3.5 3 3-2 2.5z" fill="#5B432A" stroke="#4A3A25" stroke-width="1"/>' },
  { name: '빗', at: [240, 594, 62, 1], hit: [25, 28], box: 24,
    art: '<path d="M-22-8C-22-11-20-12-17-12H17C20-12 22-11 22-8V8H18.5V-3H15.5V8H12.5V-3H9.5V8H6.5V-3H3.5V8H.500V-3H-2.5V8H-5.5V-3H-8.5V8H-11.5V-3H-14.5V8H-17.5V-3H-18.5V8H-22z" fill="#8A7161" stroke="#3E2F29" stroke-width="1.3" stroke-linejoin="round"/><path d="M-18-8.5H17" stroke="#B79D89" stroke-width="1.5"/>' },
  { name: '달팽이', at: [958, 436, 6, 1], hit: [28, 22], box: 22,
    art: '<path d="M-19 11C-10 8-14 3-17-4-18-8-12-10-10-6-8 0-5 4 2 4L17 6C21 7 22 10 18 11z" fill="#A38C78" stroke="#4C3D34" stroke-width="1.5" stroke-linejoin="round"/><path d="M-15-8l-3-6M-12-8l1-6" stroke="#4C3D34" stroke-width="1.4" stroke-linecap="round"/><circle cx="4" cy="-2" r="11" fill="#8B7361" stroke="#4C3D34" stroke-width="1.6"/><path d="M4-2C6-5 1-6 0-2-1 3 7 5 10 0 12-6 6-10 1-9" fill="none" stroke="#4C3D34" stroke-width="1.4" stroke-linecap="round"/>' },
];
export const W = 1344, H = 756, PIC = 'assets/hidden_winter.webp';
