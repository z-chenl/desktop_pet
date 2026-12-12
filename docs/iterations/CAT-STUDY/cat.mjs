// 橘白虎斑 · r2 卡通形象稿。Node 18+，无外部图片、字体或绘图库。
import { writeFileSync } from 'node:fs';
const col = {
  line: '#5a3026',
  dark: '#412723',
  ink: '#382323',
  fur: '#ffb654',
  sun: '#ffd47d',
  shine: '#ffe9ad',
  orange: '#f6933f',
  shade: '#dc722d',
  stripe: '#ce6729',
  toast: '#b85224',
  caramel: '#ec8630',
  milk: '#fffaf0',
  cream: '#ffe7bb',
  buff: '#ffcf8b',
  white: '#ffffff',
  pink: '#ff9290',
  ear: '#ff9b87',
  peach: '#ffc1a6',
  blush: '#ff916c',
  iris: '#c1c870',
  olive: '#879553',
  lime: '#f4e58b',
  pearl: '#fffccd',
};
const color = (k) => col[k] || k;
const attrs = (fill, line, w) =>
  ' fill="' +
  color(fill) +
  '"' +
  (w ? ' stroke="' + color(line) + '" stroke-width="' + w + '"' : '');
const p = (d, fill, line, w = 0) => '<path d="' + d + '"' + attrs(fill, line, w) + '/>';
const line = (d, w = 6, c = 'line') => p(d, 'none', c, w);
const edge = (d, c, w = 11) => p(d, c, 'line', w);
const oval = (x, y, rx, ry, c, l, w = 0) =>
  '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '"' + attrs(c, l, w) + '/>';
const circle = (x, y, r, c) => oval(x, y, r, r, c);
const g = (content, transform = '', id = '') =>
  '<g' +
  (id ? ' id="' + id + '"' : '') +
  (transform ? ' transform="' + transform + '"' : '') +
  '>' +
  content +
  '</g>';
const mirror = (draw) => [-1, 1].map((s) => g(draw(), 'scale(' + s + ' 1)')).join('');
const defs = [];
function clip(id, shape, art) {
  defs.push('<clipPath id="' + id + '">' + p(shape, 'white') + '</clipPath>');
  return '<g clip-path="url(#' + id + ')">' + art + '</g>';
}
function area(id, shape, c, art, w = 11) {
  return p(shape, c) + clip(id, shape, art) + line(shape, w);
}

// 耳尖短圆，耳内保留淡粉和一小撮浅色毛。
function ears() {
  const rim = 'M117 -212C149 -263 232 -363 270 -349C302 -338 309 -201 279 -89Z';
  const ear =
    edge(rim, 'fur') +
    p('M155 -222Q216 -317 262 -333Q232 -311 209 -248Z', 'shine') +
    p('M190 -188C217 -249 247 -293 262 -291C278 -288 284 -203 264 -137Z', 'ear') +
    p('M201 -184Q233 -255 265 -262Q257 -213 250 -170Z', 'peach') +
    line('M194 -197Q242 -301 263 -291Q277 -287 274 -217', 7, 'toast') +
    p(
      'M218 -155Q218 -201 240 -227Q243 -212 241 -201Q257 -218 279 -219Q255 -195 254 -162Z',
      'milk',
    ) +
    line('M239 -216L240 -199Q255 -216 277 -218', 4, 'cream');
  return (
    g(ear, 'translate(3 -1) rotate(1 210 -195)', 'ear-right') +
    g(ear, 'scale(-1 1) rotate(-5 219 -195)', 'ear-left')
  );
}

// 虎斑从额头分叉，耳根下两行短纹略微上扬。
const outline =
  'M0 -235C61 -235 105 -224 147 -211C229 -186 291 -138 308 -31Q314 6 326 20Q337 36 320 34Q342 49 339 56Q335 62 325 60C331 157 184 231 1 231C-193 231 -330 161 -326 73Q-345 75 -342 65Q-341 57 -322 44Q-346 49 -331 28Q-316 9 -312 -28C-297 -134 -233 -190 -148 -211C-104 -225 -50 -235 0 -235Z';
function markings() {
  return (
    mirror(
      () =>
        p('M219 -187C214 -159 192 -129 181 -136Q171 -143 176 -184L180 -228Z', 'caramel') +
        p('M48 -248C66 -207 77 -121 104 -122C126 -123 121 -190 110 -240Z', 'stripe') +
        p('M59 -216C64 -196 45 -153 34 -133Q27 -119 40 -123Q66 -132 78 -172Z', 'stripe') +
        p('M306 -72C281 -61 232 -40 232 -24C233 -8 274 -11 325 -29L333 -53Z', 'stripe') +
        p('M334 3C301 23 261 27 262 40C263 54 297 59 343 46Z', 'caramel') +
        p(
          'M71 -69C83 -91 111 -95 129 -83C142 -74 133 -65 117 -64Q96 -64 84 -57Q62 -50 71 -69Z',
          'shine',
        ),
    ) + p('M-30 -250Q-23 -187 -16 -149C-13 -125 -7 -102 2 -101Q14 -101 19 -145L34 -250Z', 'stripe')
  );
}
function cheeks() {
  return (
    p(
      'M-352 87Q-285 59 -251 70L-264 54Q-215 52 -167 96Q-147 119 -103 117C-55 114 -40 57 -16 50Q-1 44 11 49C43 58 51 121 104 117Q141 118 172 92Q217 51 266 52L252 66Q297 50 349 74L333 255L-344 255Z',
      'cream',
    ) +
    p(
      'M-331 94Q-266 65 -207 89L-221 73Q-195 79 -163 113C-131 146 -88 124 -64 110C-32 89 -27 60 -1 61Q19 61 40 91Q85 144 129 130C175 117 186 79 222 73L207 89Q266 65 333 94L326 250L-329 250Z',
      'milk',
    ) +
    p('M-329 78C-287 179 -136 219 10 218Q258 211 320 96L311 202L169 242H-268Z', 'cream')
  );
}
// 把第三张正脸的黄绿瞳概括成三层色块。高光固定在画面左上方。
function eye(side) {
  const x = side * 130,
    y = 23;
  const shape =
    'M-55 0C-55 -29 -36 -55 -2 -55C35 -55 55 -33 55 0C55 32 35 56 0 56C-35 56 -55 31 -55 0Z';
  const socket = oval(0, 2, 67, 66, 'shine');
  const iris = area(
    side > 0 ? 'right-iris' : 'left-iris',
    shape,
    'iris',
    p('M-62 1Q0 -36 62 1V-63H-62Z', 'olive') +
      p('M-65 15Q4 64 63 14V63H-67Z', 'lime') +
      oval(0, -5, 34, 43, 'ink') +
      p('M-34 -6C-33 -60 32 -64 34 -7Q4 -21 -34 -6Z', 'dark') +
      circle(-18, -26, 15.5, 'white') +
      circle(5, -12, 5, 'white') +
      oval(29, 28, 8, 5, 'pearl') +
      circle(16, 36, 3, 'pearl'),
    9,
  );
  return g(
    socket + iris + line('M-54 -10C-49 -44 -24 -56 -1 -56Q38 -56 51 -23', 10, 'dark'),
    'translate(' + x + ' ' + y + ') rotate(' + side * -5 + ') scale(1.07)',
    side < 0 ? 'eye-left' : 'eye-right',
  );
}
function muzzle() {
  return (
    mirror(
      () =>
        oval(207, 91, 36, 17, 'blush') +
        line('M200 86L196 92M217 86L213 92', 5, 'peach') +
        circle(64, 119, 3.8, 'caramel') +
        circle(84, 125, 3.4, 'caramel') +
        line('M249 107Q314 87 377 93', 6) +
        line('M240 134Q304 131 356 154', 6),
    ) +
    line('M0 115V128C-5 138 -23 141 -34 133M0 128C6 138 23 141 34 133', 7, 'dark') +
    edge(
      'M-23 94Q-22 86 -1 87Q21 86 23 93Q25 101 9 113Q0 120 -10 113Q-26 101 -23 94Z',
      'pink',
      6.5,
    ) +
    line('M-10 97Q-6 95 1 96', 4, 'peach')
  );
}
function head() {
  const fur = area(
    'face',
    outline,
    'fur',
    p(
      'M-350 48Q-312 -235 -33 -259Q211 -257 259 -143C153 -212 17 -223 -106 -193Q-274 -147 -310 44Z',
      'sun',
    ) +
      p('M266 -166Q320 16 211 145L292 143L367 60Z', 'orange') +
      p('M-333 -79Q-305 81 -189 127L-317 126Z', 'orange') +
      markings() +
      cheeks() +
      line('M-162 -187Q-131 -200 -103 -205', 10, 'shine') +
      circle(-182, -181, 5, 'shine'),
  );
  return ears() + fur + eye(-1) + eye(1) + muzzle();
}
const face = head();
function save(file, box, art) {
  const label =
    file === 'front'
      ? '橘白虎斑正面，浅黄绿眼睛、粉鼻和白围脖'
      : '橘白虎斑趴着歪头抬眼，前爪伸开、尾巴微卷';
  const [, , w, h] = box;
  const xml =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    box.join(' ') +
    '" width="' +
    w +
    '" height="' +
    h +
    '" role="img" aria-label="' +
    label +
    '" stroke-linecap="round" stroke-linejoin="round"><defs>' +
    defs.join('') +
    '</defs>' +
    art +
    '</svg>';
  writeFileSync(new URL(file + '.svg', import.meta.url), xml.replaceAll('><', '>\n<') + '\n');
}
// 正面审稿保留同一组五官，露出白胸的尖角和前腿环纹。
function portrait() {
  const torso =
    'M-238 115C-292 170 -315 252 -328 336Q-364 408 -385 550H363C341 457 320 405 313 339Q304 216 227 112Z';
  const chest = area(
    'neck',
    torso,
    'fur',
    p(
      'M-312 117Q-262 346 -189 372L-196 349Q-103 430 9 463Q114 427 170 375L161 399Q305 334 333 108Z',
      'orange',
    ) +
      p(
        'M-251 99Q-308 243 -172 330L-181 311Q-100 381 -60 379L-72 370Q-2 393 15 420Q75 387 128 355L119 370Q235 315 260 187Z',
        'cream',
      ) +
      p(
        'M-245 103Q-235 239 -192 277L-187 263Q-102 349 -51 347L-59 338Q2 362 20 389Q62 349 132 323L120 343Q197 303 260 160Z',
        'milk',
      ) +
      p('M-278 139Q-219 245 -64 257Q-7 262 38 274L28 265Q203 249 258 162Z', 'buff') +
      mirror(
        () =>
          p('M320 239Q257 264 206 264Q251 303 334 284Z', 'stripe') +
          p('M352 308Q249 348 208 330Q255 378 351 359Z', 'caramel') +
          p('M338 411Q209 408 145 388Q220 455 382 451Z', 'stripe') +
          line('M202 383Q183 409 177 468', 9),
      ),
  );
  return g(chest, '', 'bib') + g(face, '', 'head');
}
const headClipCount = defs.length;
const front = portrait();
const frontBox = [-430, -416, 860, 860];
save('front', frontBox, front);

// 下一张只继承头部的定义，避免带入正面胸口的裁剪路径。
defs.length = headClipCount;

// 侧卧抬头，前胸撑起，后腿自然收拢。前肢是橘色环纹，胸前由奶白色向下收尖。
function body() {
  const back =
    'M309 625Q342 433 561 377C728 306 873 279 990 361C1082 425 1091 569 1035 661Q979 758 827 751Q703 742 535 765L297 701Z';
  const haunch =
    'M981 507C928 480 863 526 844 609C792 616 771 693 807 730Q828 751 858 751C965 745 1048 687 1075 527Q1063 484 1047 466Q1030 529 981 507Z';
  const base = area(
    'back',
    back,
    'fur',
    p('M439 426Q510 702 775 685Q976 678 1079 540L1058 779L479 812Z', 'orange') +
      p('M513 558Q632 726 920 642L865 709Q747 707 688 740L544 702Z', 'buff') +
      p('M707 308C750 379 742 447 761 455C785 456 810 392 775 300Z', 'caramel') +
      p('M818 292C851 329 850 429 873 428C902 425 920 346 889 288Z', 'stripe') +
      p('M907 308C950 347 942 411 963 407Q995 398 976 316Z', 'caramel') +
      p('M1081 403Q1048 445 986 421Q1003 460 1081 453Z', 'stripe') +
      p(haunch, 'orange') +
      p(
        'M846 614C870 526 923 482 982 507Q1030 529 1047 466C1064 558 1012 657 928 703C845 728 789 680 820 649L837 624Z',
        'fur',
      ) +
      p('M927 581Q996 596 1067 540L1069 586Q1011 621 953 602Q937 598 927 581Z', 'caramel') +
      p('M945 646Q992 651 1060 614L1040 652Q994 693 945 646Z', 'orange') +
      p('M846 611Q904 601 960 666Q907 637 866 653Z', 'orange') +
      p('M843 611Q907 609 925 665Q884 753 794 702C761 679 809 619 843 611Z', 'fur') +
      p('M782 668Q824 735 923 687Q872 750 786 714Z', 'orange') +
      p('M480 435C647 360 884 266 1039 427L998 328L824 252L513 352Z', 'sun') +
      line('M777 348Q812 341 840 344', 10, 'shine') +
      circle(860, 345, 5, 'shine'),
  );
  return g(
    base +
      line('M981 507C928 480 863 526 844 609C792 616 771 693 807 730Q828 751 858 751', 10) +
      line('M844 609Q867 605 892 619', 7) +
      line('M790 699Q794 681 809 671M807 730Q805 708 823 696', 6) +
      line('M984 455Q989 464 994 479', 7, 'sun'),
    '',
    'body',
  );
}
function neck() {
  const chest =
    'M268 451C249 513 222 566 216 623Q189 722 310 750Q397 777 510 743C652 703 750 577 657 459Z';
  return g(
    area(
      'breast',
      chest,
      'orange',
      p(
        'M249 481Q228 571 287 630L287 610Q301 660 407 701Q437 712 452 726Q497 685 610 634L675 478Z',
        'cream',
      ) +
        p(
          'M265 480Q234 583 322 646L315 625Q337 651 380 663L368 645Q404 655 451 698Q495 655 567 627L556 644Q655 589 671 471Z',
          'milk',
        ) +
        p('M211 491Q326 700 667 530L629 438L269 431Z', 'buff') +
        p('M209 663Q259 698 327 673L342 678Q385 752 511 718Q397 802 199 731Z', 'shade'),
    ),
    '',
    'chest',
  );
}
function paws() {
  const far = 'M235 558Q215 635 168 676C121 721 143 782 214 784C318 786 351 742 373 674L288 561Z';
  const left =
    p(far, 'fur') +
    clip(
      'paw-far',
      far,
      p('M239 528Q262 628 322 648Q295 588 365 565Z', 'orange') +
        p('M179 566Q233 618 295 615Q257 647 168 607Z', 'stripe') +
        p('M171 626Q210 655 257 653Q218 678 151 659Z', 'caramel') +
        p('M291 730Q297 694 276 673Q313 681 328 703Q313 721 291 730Z', 'caramel') +
        p('M340 627Q322 779 152 752L149 821L358 776L377 673Z', 'orange') +
        p('M134 678Q226 644 258 702Q282 737 321 742Q264 803 168 797L134 744Z', 'sun') +
        line('M176 701Q188 689 204 688', 9, 'shine'),
    ) +
    line('M235 558Q215 635 168 676C121 721 143 782 214 784C293 786 346 755 366 691', 11) +
    line('M178 775Q164 755 180 734M220 784Q204 760 222 743', 7);
  const near =
    'M549 610C530 672 482 684 456 707C398 754 419 824 500 824C629 826 734 699 705 531Q700 504 680 484L602 519Z';
  const right =
    p(near, 'fur') +
    clip(
      'paw-near',
      near,
      p('M644 471Q716 539 658 670C596 819 442 826 413 769L403 847H722L754 463Z', 'orange') +
        p('M483 673Q543 689 571 746Q579 700 519 651Z', 'caramel') +
        p('M493 579Q625 607 728 508L664 453L538 510Z', 'orange') +
        p('M739 556Q646 618 589 605Q639 655 744 599Z', 'stripe') +
        p('M747 632Q647 679 588 652Q631 701 721 685Z', 'caramel') +
        p('M686 722Q629 730 592 707Q610 746 674 756Z', 'stripe') +
        p('M423 706Q515 655 567 739Q595 777 638 771Q541 863 429 818L390 783Z', 'sun') +
        line('M455 739Q474 718 495 719', 10, 'shine') +
        circle(513, 721, 5, 'shine'),
    ) +
    line(
      'M529 647C505 678 481 687 456 707C398 754 419 824 500 824C629 826 734 699 705 531Q700 504 680 484',
      11,
    ) +
    line('M462 817Q446 793 466 773M510 824Q494 796 514 779', 7);
  return g(left, '', 'paw-left') + g(right, '', 'paw-right');
}
function tail() {
  const shape =
    'M984 548C1061 543 1143 495 1122 386C1114 344 1090 341 1087 298C1082 233 1162 211 1211 256C1281 319 1318 476 1234 582Q1161 679 987 688Z';
  return g(
    area(
      'tail-shape',
      shape,
      'fur',
      p('M1010 635C1244 619 1301 410 1187 222L1344 310L1332 659L982 719Z', 'orange') +
        p('M1036 460Q1128 492 1121 684L1046 696L989 528Z', 'stripe') +
        p('M1111 409Q1189 504 1291 494L1255 568Q1143 560 1091 465Z', 'caramel') +
        p('M1091 327Q1177 389 1297 339L1284 409Q1210 445 1102 384Z', 'stripe') +
        p('M1071 306C1116 269 1196 321 1224 251L1176 205L1063 215Z', 'sun') +
        line('M1109 284Q1119 257 1150 259', 10, 'shine'),
    ),
    '',
    'tail',
  );
}
const shadow = p(
  'M108 740C108 696 354 684 521 679C786 672 1065 663 1146 680C1234 699 1020 760 907 768C736 781 666 781 605 813Q511 853 418 825C378 813 356 789 261 795C144 802 108 768 108 740Z',
  '#b55d17',
);
// 影子和尾巴可单独移除。保持头部坐标不变，只对整个组做旋转。
const cat = tail() + body() + neck() + paws() + g(face, 'translate(412 386) rotate(-9)', 'head');
save('cat', [0, -90, 1330, 1000], '<g id="shadow" opacity=".22">' + shadow + '</g>' + cat);
