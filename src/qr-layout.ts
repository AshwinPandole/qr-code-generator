// QR Model 2 parameters from ISO/IEC 18004:2015 Table 9 and Annex E.
// Each correction tuple is [block count, parity codewords per block] in L/M/Q/H order.
type BlockLayout = readonly [blockCount: number, parityLength: number];
interface VersionLayout {
  readonly totalCodewords: number;
  readonly correction: readonly BlockLayout[];
  readonly alignment: readonly number[];
}

export const versions: readonly VersionLayout[] = [
  { totalCodewords: 26, correction: [[1, 7], [1, 10], [1, 13], [1, 17]], alignment: [] }, // 1
  { totalCodewords: 44, correction: [[1, 10], [1, 16], [1, 22], [1, 28]], alignment: [6, 18] }, // 2
  { totalCodewords: 70, correction: [[1, 15], [1, 26], [2, 18], [2, 22]], alignment: [6, 22] }, // 3
  { totalCodewords: 100, correction: [[1, 20], [2, 18], [2, 26], [4, 16]], alignment: [6, 26] }, // 4
  { totalCodewords: 134, correction: [[1, 26], [2, 24], [4, 18], [4, 22]], alignment: [6, 30] }, // 5
  { totalCodewords: 172, correction: [[2, 18], [4, 16], [4, 24], [4, 28]], alignment: [6, 34] }, // 6
  { totalCodewords: 196, correction: [[2, 20], [4, 18], [6, 18], [5, 26]], alignment: [6, 22, 38] }, // 7
  { totalCodewords: 242, correction: [[2, 24], [4, 22], [6, 22], [6, 26]], alignment: [6, 24, 42] }, // 8
  { totalCodewords: 292, correction: [[2, 30], [5, 22], [8, 20], [8, 24]], alignment: [6, 26, 46] }, // 9
  { totalCodewords: 346, correction: [[4, 18], [5, 26], [8, 24], [8, 28]], alignment: [6, 28, 50] }, // 10
  { totalCodewords: 404, correction: [[4, 20], [5, 30], [8, 28], [11, 24]], alignment: [6, 30, 54] }, // 11
  { totalCodewords: 466, correction: [[4, 24], [8, 22], [10, 26], [11, 28]], alignment: [6, 32, 58] }, // 12
  { totalCodewords: 532, correction: [[4, 26], [9, 22], [12, 24], [16, 22]], alignment: [6, 34, 62] }, // 13
  { totalCodewords: 581, correction: [[4, 30], [9, 24], [16, 20], [16, 24]], alignment: [6, 26, 46, 66] }, // 14
  { totalCodewords: 655, correction: [[6, 22], [10, 24], [12, 30], [18, 24]], alignment: [6, 26, 48, 70] }, // 15
  { totalCodewords: 733, correction: [[6, 24], [10, 28], [17, 24], [16, 30]], alignment: [6, 26, 50, 74] }, // 16
  { totalCodewords: 815, correction: [[6, 28], [11, 28], [16, 28], [19, 28]], alignment: [6, 30, 54, 78] }, // 17
  { totalCodewords: 901, correction: [[6, 30], [13, 26], [18, 28], [21, 28]], alignment: [6, 30, 56, 82] }, // 18
  { totalCodewords: 991, correction: [[7, 28], [14, 26], [21, 26], [25, 26]], alignment: [6, 30, 58, 86] }, // 19
  { totalCodewords: 1085, correction: [[8, 28], [16, 26], [20, 30], [25, 28]], alignment: [6, 34, 62, 90] }, // 20
  { totalCodewords: 1156, correction: [[8, 28], [17, 26], [23, 28], [25, 30]], alignment: [6, 28, 50, 72, 94] }, // 21
  { totalCodewords: 1258, correction: [[9, 28], [17, 28], [23, 30], [34, 24]], alignment: [6, 26, 50, 74, 98] }, // 22
  { totalCodewords: 1364, correction: [[9, 30], [18, 28], [25, 30], [30, 30]], alignment: [6, 30, 54, 78, 102] }, // 23
  { totalCodewords: 1474, correction: [[10, 30], [20, 28], [27, 30], [32, 30]], alignment: [6, 28, 54, 80, 106] }, // 24
  { totalCodewords: 1588, correction: [[12, 26], [21, 28], [29, 30], [35, 30]], alignment: [6, 32, 58, 84, 110] }, // 25
  { totalCodewords: 1706, correction: [[12, 28], [23, 28], [34, 28], [37, 30]], alignment: [6, 30, 58, 86, 114] }, // 26
  { totalCodewords: 1828, correction: [[12, 30], [25, 28], [34, 30], [40, 30]], alignment: [6, 34, 62, 90, 118] }, // 27
  { totalCodewords: 1921, correction: [[13, 30], [26, 28], [35, 30], [42, 30]], alignment: [6, 26, 50, 74, 98, 122] }, // 28
  { totalCodewords: 2051, correction: [[14, 30], [28, 28], [38, 30], [45, 30]], alignment: [6, 30, 54, 78, 102, 126] }, // 29
  { totalCodewords: 2185, correction: [[15, 30], [29, 28], [40, 30], [48, 30]], alignment: [6, 26, 52, 78, 104, 130] }, // 30
  { totalCodewords: 2323, correction: [[16, 30], [31, 28], [43, 30], [51, 30]], alignment: [6, 30, 56, 82, 108, 134] }, // 31
  { totalCodewords: 2465, correction: [[17, 30], [33, 28], [45, 30], [54, 30]], alignment: [6, 34, 60, 86, 112, 138] }, // 32
  { totalCodewords: 2611, correction: [[18, 30], [35, 28], [48, 30], [57, 30]], alignment: [6, 30, 58, 86, 114, 142] }, // 33
  { totalCodewords: 2761, correction: [[19, 30], [37, 28], [51, 30], [60, 30]], alignment: [6, 34, 62, 90, 118, 146] }, // 34
  { totalCodewords: 2876, correction: [[19, 30], [38, 28], [53, 30], [63, 30]], alignment: [6, 30, 54, 78, 102, 126, 150] }, // 35
  { totalCodewords: 3034, correction: [[20, 30], [40, 28], [56, 30], [66, 30]], alignment: [6, 24, 50, 76, 102, 128, 154] }, // 36
  { totalCodewords: 3196, correction: [[21, 30], [43, 28], [59, 30], [70, 30]], alignment: [6, 28, 54, 80, 106, 132, 158] }, // 37
  { totalCodewords: 3362, correction: [[22, 30], [45, 28], [62, 30], [74, 30]], alignment: [6, 32, 58, 84, 110, 136, 162] }, // 38
  { totalCodewords: 3532, correction: [[24, 30], [47, 28], [65, 30], [77, 30]], alignment: [6, 26, 54, 82, 110, 138, 166] }, // 39
  { totalCodewords: 3706, correction: [[25, 30], [49, 28], [68, 30], [81, 30]], alignment: [6, 30, 58, 86, 114, 142, 170] }, // 40
];
