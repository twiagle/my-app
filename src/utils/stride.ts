/**
 * 将数组按指定步长分组
 * @param array 输入数组
 * @param strideLength 步长，必须大于0
 * @returns 分组后的二维数组
 */
const stride = <T>(array: T[], strideLength: number): T[][] => {
    if (strideLength < 1) {
        throw new Error(`strideLength (${strideLength}) must be greater than 0.`);
    }
    if (array.length % strideLength !== 0) {
        throw new Error(`array.length (${array.length}) must be multiple of strideLength (${strideLength}).`);
    }
    const strided: T[][] = [];
    for (let idx = 0; idx < array.length; idx += strideLength) {
        strided.push(array.slice(idx, idx + strideLength));
    }
    return strided;
};

export { stride };