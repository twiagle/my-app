import { stride } from './stride';

/**
 * 像素数据检查函数类型
 */
type FillCheckFunction = (pixelData: number[]) => boolean;

/**
 * 像素生成函数类型
 */
type MakePixelFunction = (filled: boolean) => number[];

/**
 * RLE 编码图像数据
 * @param imageData 图像数据数组
 * @param fillCheck 检查像素是否填充的函数
 * @param depth 像素深度，默认为1，表示灰度图，3，表示RGB，4，表示RGBA图
 * @returns RLE 编码的计数值数组
 */
const rleEncode = (imageData: Uint8ClampedArray, fillCheck: FillCheckFunction, depth: number = 1): number[] => {
    const counts: number[] = [0];
    stride(Array.from(imageData), depth)
        .map((pixelData) => fillCheck(pixelData))
        .forEach((_, idx, mask) => {
        if (idx === 0 && !mask[idx]) {
            counts[counts.length - 1] += 1;
            return;
        }
        if (idx === 0 && mask[idx]) {
            counts.push(1);
            return;
        }
        if (mask[idx - 1] === mask[idx]) {
            counts[counts.length - 1] += 1;
        }
        else {
            counts.push(1);
        }
    });
    return counts;
};

/**
 * RLE 解码为图像数据
 * @param rle RLE 计数值数组
 * @param makePixel 生成像素数据的函数
 * @returns 解码后的图像数据
 */
const rleDecode = (rle: number[], makePixel: MakePixelFunction): Uint8ClampedArray => {
    const result: number[] = [];
    let filled = false;
    for (const count of rle) {
        for (let idx = 0; idx < count; idx++) {
            const pixel = makePixel(filled);
            result.push(...pixel);
        }
        filled = !filled;
    }
    return new Uint8ClampedArray(result);
};

/**
 * 将 RLE 数组转换为字符串
 * @param rle RLE 计数值数组
 * @returns 编码后的字符串
 */
const rleToString = (rle: number[]): string => {
    let result = '';
    for (let idx = 0; idx < rle.length; idx++) {
        let count = rle[idx];
        if (idx > 2) {
            count -= rle[idx - 2];
        }
        let more = true;
        while (more) {
            let charCode = count & 0x1f;
            count >>= 5;
            more = charCode & 0x10 ? count !== -1 : count !== 0;
            if (more)
                charCode |= 0x20;
            result += String.fromCharCode(charCode + 48);
        }
    }
    return result;
};

/**
 * 从字符串解码 RLE 数组
 * @param encodedString 编码的字符串
 * @returns RLE 计数值数组
 */
const rleFromString = (encodedString: string): number[] => {
    const characterCodes = encodedString.split('').map((char: string) => char.charCodeAt(0));
    let codePointer = 0;
    let ith = 0;
    let count = 0;
    let more = 0;
    const counts: number[] = [];
    while (characterCodes[codePointer]) {
        count = 0;
        ith = 0;
        more = 1;
        while (more) {
            const char = characterCodes[codePointer] - 48;
            count |= (char & 0x1f) << (5 * ith);
            more = char & 0x20;
            codePointer++;
            ith++;
            if (!more && char & 0x10)
                count |= -1 << (5 * ith);
        }
        if (counts.length > 2) {
            count += counts[counts.length - 2];
        }
        counts.push(count);
    }
    return counts;
};

export { rleEncode, rleDecode, rleToString, rleFromString };