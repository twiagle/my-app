'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { getMap, slamMapMoveAction, setBlockers, getBlockers, splitRoom } from '@/services/visualApi';
import { rleFromString } from '@/utils/mask';
import { LinePoints } from '@/types';

export default function Rle() {
  const [resultImage, setResultImage] = useState<string | null>(null);
  const [imageInfo, setImageInfo] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mousePosition, setMousePosition] = useState<{ x: number; y: number } | null>(null);
  const [selectedCoordinate, setSelectedCoordinate] = useState<{ x: number; y: number } | null>(null);
  const [slamCoordinate, setSlamCoordinate] = useState<{ x: number; y: number } | null>(null);
  const [displayMousePosition, setDisplayMousePosition] = useState<{ x: number; y: number } | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ natural: { width: number; height: number }; display: { width: number; height: number } } | null>(null);

  // 新增的参数状态
  const [deviceId, setDeviceId] = useState<string>('');
  const [deviceTypeId, setDeviceTypeId] = useState<string>('');
  const [slamMapId, setSlamMapId] = useState<string>('');

  // 新增的绘图状态
  const [drawingMode, setDrawingMode] = useState<'none' | 'line' | 'rectangle' | 'split_room'>('none');
  const [drawingStart, setDrawingStart] = useState<{ x: number; y: number } | null>(null);
  const [drawingEnd, setDrawingEnd] = useState<{ x: number; y: number } | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  
  // 房间分割相关状态 - 只允许一条线
  const [splitLine, setSplitLine] = useState<{ start: { x: number; y: number }; end: { x: number; y: number } } | null>(null);
  const [isSplitMode, setIsSplitMode] = useState(false);
  
  // 防抖相关状态
  const [lastMousePosition, setLastMousePosition] = useState<{ x: number; y: number } | null>(null);
  const [drawingTimeout, setDrawingTimeout] = useState<NodeJS.Timeout | null>(null);
  
  // 保存绘制的图形
  const [virtualWalls, setVirtualWalls] = useState<Array<{ start: { x: number; y: number }; end: { x: number; y: number } }>>([]);
  const [restrictedAreas, setRestrictedAreas] = useState<Array<{ topLeft: { x: number; y: number }; bottomRight: { x: number; y: number } }>>([]);

  // 新增：解码后的字符串状态
  const [decodedString, setDecodedString] = useState<string>('');
  
  // COCO RLE mask 相关状态
  const [rleMaskImage, setRleMaskImage] = useState<string | null>(null);
  const [rleMaskInfo, setRleMaskInfo] = useState<{ width: number; height: number; totalPixels: number } | null>(null);

  const imageRef = useRef<HTMLImageElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rleMaskCanvasRef = useRef<HTMLCanvasElement>(null);
  
  // COCO RLE mask 数据
  const sizes = [238, 390]; // [height, width]
  const counts = 'QlP1i0l0NV42jKN7\\OnN1f3`2bL^MHe0W3_3lNT101OFoMVKR2j4iN`10000000000000001TOeIc0d6O00000000PJ_OS5a0jJFR5:mJGS59mJGS59mJGS59mJGS59mJGS59mJGS59mJGS5:lJFT5:lJA^OLf5c0P10UN_OiLa0[2^OYL01O\\1c0S2j0dMVOUOHV2T1cNTOWOHW2S1bNUOWOHW2Q1dNWOUOHW2Q1dNVOVOIV2Q1dNWOUOHW2Q1XNCA\\OW2Q1XNCA\\OV2R1YNBA\\OU2S1ZNAA\\OV2R1YNBA\\OW2Q1XNCA\\OW2Q1XNCi2=WMCi2=WMCi2?UMAk2?UMAk2=WMCCYOX2IRMO20>a0c0>BZOR38\\M>BZOR38\\M>BZOR38\\M>BZOR38\\M>BZOR3:ZM<DZOR3:ZM<EYOQ39\\M>BZOR38\\M>CYOQ39\\M>ESOS3?XM>d3B\\L>d3B\\L>d3B\\L>d3B\\L>d3B\\L>d3B\\L>d3B\\L>d3C[L=e3DZL<f3DZL<f3B\\L>d3B\\L>d3B\\L>d3B\\L>d3B\\L>d3B\\L>l3SO[Lm0f3QO[Lo0R50000000000000O1001POnIb0_6000000000000000_J_O\\O0Q4a0cL@ZO0S4`0cL@ZO0S4a0bL_O\\OOR4b0bL_O\\OOR4b0cL^OT4b0Z1200000000bJAm3?_K_OI2h4?^KBHOj4?]KDHNj4>]KEILk4?\\KFHKl4?[KGIJn4=YKIIKm4<ZKIIJn4=YKIIJn4=YKHJLl4<[KGIMl4<\\KEIOk4<\\KEIOk4<^KAANN41Kk4b0QL@RO31Mc41[K?o0_OSO5OLc43[K=P1_OSO5OKd44ZK=P1_OTO110`43[K=P1_O_O1V43[K=P1_O_O0W45YK<Q1_O@OV46YK<`69000000000001OO100001O0jJWOo3Q2HkMUKT2]2f2D=VNiJEnmf0';
  // 使用 rleFromString 解码 RLE mask
  const decodeRLEMask = (rleString: string, sizes: number[]): { binaryMask: number[]; width: number; height: number } => {
    const [height, width] = sizes;
    const totalPixels = height * width;
    
    try {
      // 使用 rleFromString 解码 RLE 字符串
      const rleCounts = rleFromString(rleString);
      console.log('解码的 RLE counts:', rleCounts);
      console.log('counts 长度:', rleCounts.length);
      console.log('前10个 counts:', rleCounts.slice(0, 10));
      
      // 分析 RLE counts 结构
      let backgroundPixels = 0;
      let foregroundPixels = 0;
      for (let i = 0; i < rleCounts.length; i++) {
        if (i % 2 === 0) {
          backgroundPixels += rleCounts[i];
        } else {
          foregroundPixels += rleCounts[i];
        }
      }
      console.log('RLE 结构分析:', {
        backgroundPixels,
        foregroundPixels,
        totalRLEPixels: backgroundPixels + foregroundPixels
      });
      
      // 使用参考函数的方式：RLE counts 直接按顺序填充，然后按列重塑
      let mask = [];
      let currentValue = 0;
      
      for (let count of rleCounts) {
        for (let i = 0; i < count; i++) {
          mask.push(currentValue);
        }
        currentValue = 1 - currentValue; // 交替切换 0 和 1
      }
      
      console.log('RLE 填充完成:', {
        maskLength: mask.length,
        expectedLength: totalPixels,
        foregroundPixels: mask.filter(p => p === 1).length,
        backgroundPixels: mask.filter(p => p === 0).length
      });
      
      // 按列重塑为2D数组，然后转换为行主序的一维数组
      const rowMajorMask = new Array(totalPixels).fill(0);
      for (let i = 0; i < height; i++) {
        for (let j = 0; j < width; j++) {
          const columnMajorIndex = i + j * height; // 列优先索引
          const rowMajorIndex = i * width + j;     // 行优先索引
          if (columnMajorIndex < mask.length) {
            rowMajorMask[rowMajorIndex] = mask[columnMajorIndex];
          }
        }
      }
      
      const actualForegroundPixels = rowMajorMask.filter(p => p === 1).length;
      const actualBackgroundPixels = rowMajorMask.filter(p => p === 0).length;
      
      console.log('解码完成（按列重塑）:', {
        width,
        height,
        totalPixels,
        actualForegroundPixels,
        actualBackgroundPixels,
        rleForegroundPixels: foregroundPixels,
        rleBackgroundPixels: backgroundPixels,
        pixelMatch: actualForegroundPixels === foregroundPixels && actualBackgroundPixels === backgroundPixels,
        processingMethod: 'RLE counts -> column-major mask -> row-major conversion'
      });
      
      return { binaryMask: rowMajorMask, width, height };
    } catch (error) {
      console.error('RLE 解码失败:', error);
      throw error;
    }
  };

  // 在 Canvas 上绘制 RLE mask
  const drawRLEMaskOnCanvas = (binaryMask: number[], width: number, height: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    
    if (!ctx) {
      throw new Error('无法获取 Canvas 上下文');
    }
    
    const imageData = ctx.createImageData(width, height);
    const data = imageData.data;
    
    for (let i = 0; i < binaryMask.length; i++) {
      const value = binaryMask[i] * 255; // 将 0/1 转换为 0/255
      const offset = i * 4;
      data[offset] = value;     // 红色通道
      data[offset + 1] = value; // 绿色通道
      data[offset + 2] = value; // 蓝色通道
      data[offset + 3] = 255;   // Alpha 通道
    }
    
    ctx.putImageData(imageData, 0, 0);
    return canvas.toDataURL();
  };

  // 组件挂载时解码 RLE mask
  useEffect(() => {
    try {
      console.log('开始解码 RLE mask...');
      const { binaryMask, width, height } = decodeRLEMask(counts, sizes);
      const maskImageUrl = drawRLEMaskOnCanvas(binaryMask, width, height);
      
      setRleMaskImage(maskImageUrl);
      setRleMaskInfo({
        width,
        height,
        totalPixels: binaryMask.length
      });
      
      console.log('RLE mask 解码成功:', {
        width,
        height,
        totalPixels: binaryMask.length,
        foregroundPixels: binaryMask.filter(p => p === 1).length
      });
    } catch (error) {
      console.error('RLE mask 解码失败:', error);
    }
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!deviceId) {
      setError('请填写设备ID');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResultImage(null);

    try {
      // 并行获取图片和禁区数据
      const [mapResult, blockersResult] = await Promise.all([
        getMap({
          deviceId,
          deviceTypeId,
          slamMapId: parseInt(slamMapId)
        }),
        getBlockers({
          slam_map_id: parseInt(slamMapId),
          deviceId,
          deviceTypeId,
        })
      ]);

      console.log('获取地图结果:', mapResult);
      console.log('获取禁区结果:', blockersResult);

      if (mapResult.success && mapResult.imageUrl) {
        setResultImage(mapResult.imageUrl);
        setImageInfo(mapResult.imageInfo);
        
        // 等待图片加载完成后设置尺寸并绘制
        const img = new Image();
        img.onload = () => {
          // 手动触发图片尺寸计算
          if (imageRef.current) {
            const rect = imageRef.current.getBoundingClientRect();
            setImageDimensions({
              natural: { width: img.naturalWidth, height: img.naturalHeight },
              display: { width: rect.width, height: rect.height }
            });
          }
        };
        img.src = mapResult.imageUrl;
      } else {
        setError(mapResult.error || '获取图片失败');
      }

      // 处理禁区数据
      if (blockersResult.virtual_walls || blockersResult.no_go_areas) {
        // 转换虚拟墙数据格式
        if (blockersResult.virtual_walls) {
          const virtualWallsData = blockersResult.virtual_walls.map((wall) => ({
            start: { x: wall[0], y: wall[1] },
            end: { x: wall[2], y: wall[3] }
          }));
          setVirtualWalls(virtualWallsData);
          console.log('加载虚拟墙数据:', virtualWallsData);
        } else {
          setVirtualWalls([]);
        }

        // 转换禁区数据格式
        if (blockersResult.no_go_areas) {
          const noGoAreasData = blockersResult.no_go_areas.map((area) => ({
            topLeft: { x: area[0], y: area[1] },
            bottomRight: { x: area[2], y: area[3] }
          }));
          setRestrictedAreas(noGoAreasData);
          console.log('加载禁区数据:', noGoAreasData);
        } else {
          setRestrictedAreas([]);
        }
      } else {
        // 如果没有数据，清空现有数据
        setVirtualWalls([]);
        setRestrictedAreas([]);
      }

    } catch (err) {
      console.error('请求失败:', err);
      setError('请求失败，请重试');
    } finally {
      setIsLoading(false);
    }
  }, [deviceId, deviceTypeId, slamMapId]);

  const handleImageMouseMove = (event: React.MouseEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    const rect = img.getBoundingClientRect();

    // 根据当前模式选择正确的尺寸
    let naturalWidth, naturalHeight;
    
    if (isSplitMode) {
      // 房间分割模式：使用 RLE mask 尺寸
      naturalWidth = sizes[1];  // 390
      naturalHeight = sizes[0]; // 238
    } else {
      // 普通模式：使用 imageInfo 尺寸
      naturalWidth = imageInfo?.width;
      naturalHeight = imageInfo?.height;
    }

    // 获取图片的显示尺寸
    const displayWidth = rect.width;
    const displayHeight = rect.height;

    // 计算缩放比例（显示尺寸到像素尺寸的转换）
    const scaleX = naturalWidth / displayWidth;
    const scaleY = naturalHeight / displayHeight;

    // 计算鼠标在显示图片中的位置
    const displayX = event.clientX - rect.left;
    const displayY = event.clientY - rect.top;

    // 转换为图片实际像素坐标
    const pixelX = Math.round(displayX * scaleX);
    const pixelY = Math.round(displayY * scaleY);

    // 打印图片尺寸信息（只在第一次或尺寸变化时打印）
    if (!imageDimensions ||
      imageDimensions.natural.width !== naturalWidth ||
      imageDimensions.natural.height !== naturalHeight ||
      imageDimensions.display.width !== displayWidth ||
      imageDimensions.display.height !== displayHeight) {

      console.log('=== 图片尺寸信息 ===');
      console.log('模式:', isSplitMode ? '房间分割模式' : '普通模式');
      console.log('实际像素尺寸:', naturalWidth, 'x', naturalHeight);
      console.log('显示尺寸:', displayWidth, 'x', displayHeight);
      console.log('缩放比例:', { scaleX, scaleY });
      console.log('==================');

      setImageDimensions({
        natural: { width: naturalWidth, height: naturalHeight },
        display: { width: displayWidth, height: displayHeight }
      });
    }

    // 打印鼠标像素坐标
    console.log('鼠标像素坐标:', { x: pixelX, y: pixelY });

    setMousePosition({ x: pixelX, y: pixelY });
    setDisplayMousePosition({ x: displayX, y: displayY });
  };

  // 房间分割模式下的鼠标点击处理 - 只允许一条线
  const handleSplitRoomClick = (event: React.MouseEvent<HTMLImageElement>) => {
    if (!isSplitMode) return;

    const img = event.currentTarget;
    const rect = img.getBoundingClientRect();
    
    // 使用 RLE mask 的尺寸 (sizes = [height, width])
    const naturalWidth = sizes[1];  // 390
    const naturalHeight = sizes[0]; // 238
    
    console.log('RLE mask 尺寸:', { width: naturalWidth, height: naturalHeight });
    console.log('图片显示尺寸:', { width: rect.width, height: rect.height });

    // 计算缩放比例
    const scaleX = naturalWidth / rect.width;
    const scaleY = naturalHeight / rect.height;
    
    const displayX = event.clientX - rect.left;
    const displayY = event.clientY - rect.top;
    
    const pixelX = Math.round(displayX * scaleX);
    const pixelY = Math.round(displayY * scaleY);

    console.log('点击坐标计算:', {
      display: { x: displayX, y: displayY },
      pixel: { x: pixelX, y: pixelY },
      scale: { x: scaleX, y: scaleY }
    });

    if (!drawingStart) {
      // 第一次点击，设置起点
      setDrawingStart({ x: pixelX, y: pixelY });
      console.log('房间分割起点:', { x: pixelX, y: pixelY });
    } else {
      // 第二次点击，设置终点并完成线条（替换之前的线条）
      const newLine = {
        start: drawingStart,
        end: { x: pixelX, y: pixelY }
      };
      
      setSplitLine(newLine); // 只保存一条线
      console.log('房间分割线条完成:', newLine);
      
      // 重置绘图状态
      setDrawingStart(null);
      setDrawingEnd(null);
    }
  };

  const handleImageClick = (event: React.MouseEvent<HTMLImageElement>) => {
    const img = event.currentTarget;
    const rect = img.getBoundingClientRect();
    // 优先使用 SplitMapResponse.imageInfo 里的实际尺寸信息
    let naturalWidth;
    let naturalHeight;

    if (imageInfo && imageInfo.width && imageInfo.height) {
      naturalWidth = imageInfo.width;
      naturalHeight = imageInfo.height;
    }

    // 获取图片的显示尺寸
    const displayWidth = rect.width;
    const displayHeight = rect.height;

    // 计算缩放比例（显示尺寸到像素尺寸的转换）
    const scaleX = naturalWidth / displayWidth;
    const scaleY = naturalHeight / displayHeight;

    // 计算鼠标在显示图片中的位置
    const displayX = event.clientX - rect.left;
    const displayY = event.clientY - rect.top;

    // 转换为图片实际像素坐标
    const pixelX = Math.round(displayX * scaleX);
    const pixelY = Math.round(displayY * scaleY);

    console.log('点击像素坐标:', { x: pixelX, y: pixelY });

    setSelectedCoordinate({ x: pixelX, y: pixelY });
    setSlamCoordinate(null);
  };

  // 开始绘图
  const startDrawing = (mode: 'line' | 'rectangle') => {
    setDrawingMode(mode);
    setDrawingStart(null);
    setDrawingEnd(null);
    setIsDrawing(false);
  };

  // 停止绘图
  const stopDrawing = () => {
    setDrawingMode('none');
    setDrawingStart(null);
    setDrawingEnd(null);
    setIsDrawing(false);
  };

  // 开始房间分割模式
  const startSplitRoom = () => {
    setIsSplitMode(true);
    setDrawingMode('split_room');
    setDrawingStart(null);
    setDrawingEnd(null);
    setIsDrawing(false);
    console.log('进入房间分割模式');
  };

  // 停止房间分割模式
  const stopSplitRoom = () => {
    setIsSplitMode(false);
    setDrawingMode('none');
    setDrawingStart(null);
    setDrawingEnd(null);
    setIsDrawing(false);
    console.log('退出房间分割模式');
  };

  // 清空分割线条
  const clearSplitLine = () => {
    setSplitLine(null);
    setDrawingStart(null);
    setDrawingEnd(null);
    console.log('清空分割线条');
  };

  // 执行房间分割
  const executeSplitRoom = async () => {
    if (!splitLine) {
      setError('请先绘制分割线条');
      return;
    }

    if (!deviceId || !deviceTypeId || !slamMapId) {
      setError('请填写完整的设备信息');
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      // 转换分割线条格式 - 只发送一条线
      const linePoints: LinePoints = {
        start_x: splitLine.start.x,
        start_y: splitLine.start.y,
        end_x: splitLine.end.x,
        end_y: splitLine.end.y
      };

      console.log('执行房间分割:', {
        slam_map_id: parseInt(slamMapId),
        line_points: linePoints
      });

      const result = await splitRoom({
        slam_map_id: parseInt(slamMapId),
        line_points: linePoints,
        deviceId,
        deviceTypeId
      });

      console.log('房间分割成功:', result);
      alert('房间分割成功！');
      
      // 清空分割线条
      clearSplitLine();
      
    } catch (err) {
      console.error('房间分割失败:', err);
      setError('房间分割失败: ' + (err instanceof Error ? err.message : '未知错误'));
    } finally {
      setIsLoading(false);
    }
  };

  // 绘制已保存的图形
  const drawSavedShapes = useCallback((ctx: CanvasRenderingContext2D) => {
    if (!imageDimensions || !imageInfo) return;

    // 绘制已保存的虚拟墙
    virtualWalls.forEach((wall) => {
      const startX = Math.round((wall.start.x / imageInfo.width) * imageDimensions.display.width);
      const startY = Math.round((wall.start.y / imageInfo.height) * imageDimensions.display.height);
      const endX = Math.round((wall.end.x / imageInfo.width) * imageDimensions.display.width);
      const endY = Math.round((wall.end.y / imageInfo.height) * imageDimensions.display.height);

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = 'blue';
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    // 绘制已保存的禁区
    restrictedAreas.forEach((area) => {
      const x = Math.round((area.topLeft.x / imageInfo.width) * imageDimensions.display.width);
      const y = Math.round((area.topLeft.y / imageInfo.height) * imageDimensions.display.height);
      const width = Math.round(((area.bottomRight.x - area.topLeft.x) / imageInfo.width) * imageDimensions.display.width);
      const height = Math.round(((area.bottomRight.y - area.topLeft.y) / imageInfo.height) * imageDimensions.display.height);

      ctx.fillStyle = 'rgba(255, 0, 0, 0.3)';
      ctx.fillRect(x, y, width, height);
      ctx.strokeStyle = 'red';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);
    });

    // 绘制房间分割线条 - 只绘制一条线
    if (splitLine) {
      const startX = Math.round((splitLine.start.x / imageInfo.width) * imageDimensions.display.width);
      const startY = Math.round((splitLine.start.y / imageInfo.height) * imageDimensions.display.height);
      const endX = Math.round((splitLine.end.x / imageInfo.width) * imageDimensions.display.width);
      const endY = Math.round((splitLine.end.y / imageInfo.height) * imageDimensions.display.height);

      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = 'green';
      ctx.lineWidth = 4;
      ctx.stroke();

      // 绘制线条标签
      const midX = (startX + endX) / 2;
      const midY = (startY + endY) / 2;
      ctx.fillStyle = 'green';
      ctx.font = 'bold 14px Arial';
      ctx.textAlign = 'center';
      ctx.fillText('分割线', midX, midY);
    }
  }, [imageDimensions, imageInfo, virtualWalls, restrictedAreas, splitLine]);

  // 绘制当前预览
  const drawCurrentPreview = useCallback((ctx: CanvasRenderingContext2D) => {
    if (!imageDimensions || !imageInfo || !drawingStart || !drawingEnd) return;

    // 平滑绘制：使用整数坐标避免抖动
    const startX = Math.round((drawingStart.x / imageInfo.width) * imageDimensions.display.width);
    const startY = Math.round((drawingStart.y / imageInfo.height) * imageDimensions.display.height);
    const endX = Math.round((drawingEnd.x / imageInfo.width) * imageDimensions.display.width);
    const endY = Math.round((drawingEnd.y / imageInfo.height) * imageDimensions.display.height);

    if (drawingMode === 'line') {
      // 绘制预览线条（虚线样式）
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(startX, startY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.setLineDash([]); // 重置虚线样式
      
      // 绘制起点和终点标记
      ctx.beginPath();
      ctx.arc(startX, startY, 4, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
      ctx.fill();
      
      ctx.beginPath();
      ctx.arc(endX, endY, 4, 0, 2 * Math.PI);
      ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
      ctx.fill();
      
    } else if (drawingMode === 'rectangle') {
      const x = Math.round((Math.min(drawingStart.x, drawingEnd.x) / imageInfo.width) * imageDimensions.display.width);
      const y = Math.round((Math.min(drawingStart.y, drawingEnd.y) / imageInfo.height) * imageDimensions.display.height);
      const width = Math.round((Math.abs(drawingEnd.x - drawingStart.x) / imageInfo.width) * imageDimensions.display.width);
      const height = Math.round((Math.abs(drawingEnd.y - drawingStart.y) / imageInfo.height) * imageDimensions.display.height);

      // 绘制预览矩形（虚线边框）
      ctx.setLineDash([5, 5]);
      ctx.strokeStyle = 'rgba(255, 0, 0, 0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, width, height);
      ctx.setLineDash([]); // 重置虚线样式
      
      // 绘制半透明填充
      ctx.fillStyle = 'rgba(255, 0, 0, 0.1)';
      ctx.fillRect(x, y, width, height);
      
      // 绘制角点标记
      const corners = [
        { x, y }, // 左上
        { x: x + width, y }, // 右上
        { x: x + width, y: y + height }, // 右下
        { x, y: y + height } // 左下
      ];
      
      corners.forEach(corner => {
        ctx.beginPath();
        ctx.arc(corner.x, corner.y, 3, 0, 2 * Math.PI);
        ctx.fillStyle = 'rgba(255, 0, 0, 0.8)';
        ctx.fill();
      });
    }
  }, [imageDimensions, imageInfo, drawingStart, drawingEnd, drawingMode]);

  // 在 Canvas 上绘制所有图形
  const drawOnCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageDimensions || !imageInfo) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 设置高质量绘制
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    console.log('开始绘制 Canvas:', {
      canvasSize: { width: canvas.width, height: canvas.height },
      imageDimensions,
      imageInfo,
      virtualWalls: virtualWalls.length,
      restrictedAreas: restrictedAreas.length
    });

    // 清空 Canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 使用分离式绘制函数
    drawSavedShapes(ctx);
    drawCurrentPreview(ctx);
  }, [imageDimensions, imageInfo, virtualWalls, restrictedAreas, drawSavedShapes, drawCurrentPreview]);



  // 当图片信息或图形数据更新时，重新绘制 Canvas
  useEffect(() => {
    console.log('useEffect 触发:', { imageInfo, imageDimensions, virtualWalls: virtualWalls.length, restrictedAreas: restrictedAreas.length });
    if (imageInfo && imageDimensions) {
      console.log('开始绘制 Canvas');
      drawOnCanvas();
    }
  }, [imageInfo, imageDimensions, virtualWalls, restrictedAreas, drawOnCanvas]);

  // 当分割线条变化时，重新绘制 RLE mask Canvas
  useEffect(() => {
    if (isSplitMode && rleMaskCanvasRef.current) {
      const canvas = rleMaskCanvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) return;
      
      console.log('绘制分割线条到 Canvas:', {
        hasSplitLine: !!splitLine,
        canvasSize: { width: canvas.width, height: canvas.height },
        rleMaskSize: { width: sizes[1], height: sizes[0] }
      });
      
      // 清空 Canvas
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // 绘制分割线条 - 只绘制一条线
      if (splitLine) {
        const startX = splitLine.start.x;
        const startY = splitLine.start.y;
        const endX = splitLine.end.x;
        const endY = splitLine.end.y;

        console.log('绘制分割线:', {
          start: { x: startX, y: startY },
          end: { x: endX, y: endY }
        });

        ctx.beginPath();
        ctx.moveTo(startX, startY);
        ctx.lineTo(endX, endY);
        ctx.strokeStyle = 'green';
        ctx.lineWidth = 4;
        ctx.stroke();

        // 绘制线条标签
        const midX = (startX + endX) / 2;
        const midY = (startY + endY) / 2;
        ctx.fillStyle = 'green';
        ctx.font = 'bold 14px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('分割线', midX, midY);
      }
    }
  }, [splitLine, isSplitMode]);

  // 清理定时器
  useEffect(() => {
    return () => {
      if (drawingTimeout) {
        clearTimeout(drawingTimeout);
      }
    };
  }, [drawingTimeout]);

  // 组件挂载时，如果有必要的参数，自动获取数据
  // useEffect(() => {
  //   if (deviceId && slamMapId) {
  //     handleSubmit();
  //   }
  // }, [deviceId, slamMapId, handleSubmit]); // 现在可以安全地添加 handleSubmit 依赖

  // 完成绘图并保存
  const finishDrawing = () => {
    if (!drawingStart || !drawingEnd) return;

    // 检查起点和终点是否相同（或非常接近）
    const distance = Math.sqrt(
      Math.pow(drawingEnd.x - drawingStart.x, 2) + 
      Math.pow(drawingEnd.y - drawingStart.y, 2)
    );
    
    if (distance < 5) {
      console.log('起点和终点太近，不保存图形');
      setDrawingStart(null);
      setDrawingEnd(null);
      setIsDrawing(false);
      return;
    }

    console.log('完成绘图:', {
      mode: drawingMode,
      start: drawingStart,
      end: drawingEnd,
      distance: distance.toFixed(2)
    });

    if (drawingMode === 'line') {
      // 保存虚拟墙
      setVirtualWalls(prev => {
        const newWalls = [...prev, { start: drawingStart, end: drawingEnd }];
        console.log('保存虚拟墙:', newWalls);
        return newWalls;
      });
    } else if (drawingMode === 'rectangle') {
      // 保存禁区
      setRestrictedAreas(prev => {
        const newAreas = [...prev, { 
          topLeft: { 
            x: Math.min(drawingStart.x, drawingEnd.x), 
            y: Math.min(drawingStart.y, drawingEnd.y) 
          }, 
          bottomRight: { 
            x: Math.max(drawingStart.x, drawingEnd.x), 
            y: Math.max(drawingStart.y, drawingEnd.y) 
          } 
        }];
        console.log('保存禁区:', newAreas);
        return newAreas;
      });
    }

    // 重置绘图状态
    setDrawingStart(null);
    setDrawingEnd(null);
    setIsDrawing(false);
    
    // 立即重新绘制 Canvas
    setTimeout(() => {
      console.log('重新绘制 Canvas');
      drawOnCanvas();
    }, 100);
  };

  // 处理鼠标按下事件
  const handleMouseDown = (event: React.MouseEvent<HTMLImageElement>) => {
    if (drawingMode === 'none') return;

    const img = event.currentTarget;
    const rect = img.getBoundingClientRect();
    const naturalWidth = imageInfo?.width;
    const naturalHeight = imageInfo?.height;
    
    if (!naturalWidth || !naturalHeight) return;

    // 计算缩放比例（显示尺寸到像素尺寸的转换）
    const scaleX = naturalWidth / rect.width;
    const scaleY = naturalHeight / rect.height;
    
    const displayX = event.clientX - rect.left;
    const displayY = event.clientY - rect.top;
    
    const pixelX = Math.round(displayX * scaleX);
    const pixelY = Math.round(displayY * scaleY);
    
    console.log('鼠标按下:', { 
      mode: drawingMode,
      display: { x: displayX, y: displayY }, 
      pixel: { x: pixelX, y: pixelY },
      rect: { width: rect.width, height: rect.height },
      natural: { width: naturalWidth, height: naturalHeight }
    });
    
    setDrawingStart({ x: pixelX, y: pixelY });
    setIsDrawing(true);
  };

  // 处理鼠标移动事件
  const handleMouseMove = (event: React.MouseEvent<HTMLImageElement>) => {
    if (!isDrawing || !drawingStart) return;

    const img = event.currentTarget;
    const rect = img.getBoundingClientRect();
    const naturalWidth = imageInfo?.width;
    const naturalHeight = imageInfo?.height;
    
    if (!naturalWidth || !naturalHeight) return;

    // 计算缩放比例（显示尺寸到像素尺寸的转换）
    const scaleX = naturalWidth / rect.width;
    const scaleY = naturalHeight / rect.height;
    
    const displayX = event.clientX - rect.left;
    const displayY = event.clientY - rect.top;
    
    const pixelX = Math.round(displayX * scaleX);
    const pixelY = Math.round(displayY * scaleY);
    
    // 边界检查：确保坐标在图片范围内
    const clampedX = Math.max(0, Math.min(pixelX, naturalWidth - 1));
    const clampedY = Math.max(0, Math.min(pixelY, naturalHeight - 1));
    
    // 防抖处理：只有当移动距离超过阈值时才更新
    if (lastMousePosition && 
        Math.abs(lastMousePosition.x - clampedX) < 2 && 
        Math.abs(lastMousePosition.y - clampedY) < 2) {
      return; // 如果移动距离很小，跳过更新
    }
    
    // 更新最后鼠标位置
    setLastMousePosition({ x: clampedX, y: clampedY });
    
    // 清除之前的定时器
    if (drawingTimeout) {
      clearTimeout(drawingTimeout);
    }
    
    // 设置新的定时器，延迟更新绘制
    const newTimeout = setTimeout(() => {
      setDrawingEnd({ x: clampedX, y: clampedY });
      requestAnimationFrame(() => {
        drawOnCanvas();
      });
    }, 16); // 约60fps的更新频率
    
    setDrawingTimeout(newTimeout);
  };

  // 处理鼠标松开事件
  const handleMouseUp = () => {
    if (!isDrawing || !drawingStart) return;
    
    // 如果没有 drawingEnd，使用当前鼠标位置作为终点
    if (!drawingEnd && drawingStart) {
      // 创建一个小的虚拟墙（1像素）
      setDrawingEnd({ x: drawingStart.x + 1, y: drawingStart.y + 1 });
    }
    
    setIsDrawing(false);
    
    // 自动保存绘制的图形
    setTimeout(() => {
      finishDrawing();
    }, 50);
  };

  const handleSendCoordinate = async () => {
    if (!selectedCoordinate) {
      setError('请先选择坐标');
      return;
    }

    if (!deviceId) {
      setError('请填写设备ID');
      return;
    }

    try {
      const result = await slamMapMoveAction({
        visualCoordinate: {
          x_visual: selectedCoordinate.x,
          y_visual: selectedCoordinate.y
        },
        deviceId,
        deviceTypeId,
        slamMapId: parseInt(slamMapId)
      });

      console.log('移动动作结果:', result);
      setSlamCoordinate({ x: result.x_slam, y: result.y_slam });
    } catch (err) {
      console.error(err);
      setError('发送坐标失败');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-6">
          <h1 className="text-3xl font-bold text-gray-900 mb-8 text-center">
            图片分割处理
          </h1>


          {/* COCO RLE Mask 展示区域 */}
          <div className="mb-8 bg-blue-50 border border-blue-300 rounded-lg p-4">
            <h3 className="text-lg font-medium text-gray-900 mb-2">COCO RLE Mask 解码</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* 左侧：RLE 数据信息 */}
                <div className="space-y-3">
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">RLE 数据信息:</h4>
                    <div className="bg-white p-3 rounded border text-sm text-gray-800">
                      <div>尺寸: {sizes[0]} x {sizes[1]} (高度 x 宽度)</div>
                      <div>总像素数: {sizes[0] * sizes[1]}</div>
                      <div>RLE 字符串长度: {counts.length} 字符</div>
                    </div>
                  </div>
                  
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">RLE 字符串:</h4>
                    <pre className="bg-white p-3 rounded border text-xs text-gray-600 overflow-x-auto break-all max-h-32">
                      {counts}
                    </pre>
                  </div>
                </div>

                {/* 右侧：解码后的 mask 图像 */}
                <div className="space-y-3">
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">解码后的 Mask 图像:</h4>
                    {rleMaskImage ? (
                      <div className="bg-white p-3 rounded border">
                        <div className="relative">
                          <img
                            src={rleMaskImage}
                            alt="RLE Mask"
                            className="max-w-full h-auto border rounded cursor-crosshair"
                            style={{ maxHeight: '300px' }}
                            onClick={isSplitMode ? handleSplitRoomClick : undefined}
                            onMouseMove={isSplitMode ? handleImageMouseMove : undefined}
                          />
                          
                          {/* 鼠标位置显示 */}
                          {displayMousePosition && isSplitMode && (
                            <div
                              className="absolute bg-green-500 text-white text-xs px-2 py-1 rounded pointer-events-none"
                              style={{
                                left: displayMousePosition.x + 10,
                                top: displayMousePosition.y - 20,
                                zIndex: 10
                              }}
                            >
                              ({mousePosition?.x}, {mousePosition?.y})
                            </div>
                          )}
                          
                          {/* 使用 Canvas 绘制分割线条 */}
                          {isSplitMode && (
                            <canvas
                              ref={rleMaskCanvasRef}
                              className="absolute inset-0 w-full h-full pointer-events-none"
                              style={{ 
                                zIndex: 5,
                                width: '100%',
                                height: '100%'
                              }}
                              width={sizes[1]}
                              height={sizes[0]}
                            />
                          )}
                        </div>
                        
                        {rleMaskInfo && (
                          <div className="mt-2 text-xs text-gray-600">
                            <div>图像尺寸: {rleMaskInfo.width} x {rleMaskInfo.height}</div>
                            <div>总像素: {rleMaskInfo.totalPixels}</div>
                          </div>
                        )}
                        
                        {/* 房间分割控制按钮 */}
                        <div className="mt-4 space-y-2">
                          <div className="flex gap-2 flex-wrap">
                            <button
                              onClick={startSplitRoom}
                              className={`px-3 py-2 text-sm rounded transition-colors ${
                                isSplitMode 
                                  ? 'bg-green-600 text-white' 
                                  : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                              }`}
                            >
                              {isSplitMode ? '房间分割模式 (已激活)' : '开始房间分割'}
                            </button>
                            
                            {isSplitMode && (
                              <>
                                <button
                                  onClick={stopSplitRoom}
                                  className="px-3 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                                >
                                  退出分割模式
                                </button>
                                
                                <button
                                  onClick={clearSplitLine}
                                  className="px-3 py-2 text-sm bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors"
                                >
                                  清空线条
                                </button>
                                
                                <button
                                  onClick={executeSplitRoom}
                                  disabled={!splitLine || !deviceId || !deviceTypeId || !slamMapId}
                                  className="px-3 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
                                >
                                  执行分割 {splitLine ? '(已绘制)' : '(未绘制)'}
                                </button>
                              </>
                            )}
                          </div>
                          
                          {isSplitMode && (
                            <div className="text-xs text-gray-600">
                              <p>💡 点击两次来绘制分割线条：第一次点击设置起点，第二次点击设置终点</p>
                              <p>状态: {splitLine ? '已绘制分割线' : '未绘制分割线'}</p>
                              <p>注意: 只能绘制一条分割线，重新绘制会替换之前的线条</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white p-3 rounded border text-gray-500 text-center">
                        正在解码 RLE mask...
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 参数输入区域 */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                设备ID
              </label>

              <input
                type="text"
                value={deviceId}
                onChange={(e) => setDeviceId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                placeholder="请输入设备ID"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                设备类型ID
              </label>
              <input
                type="text"
                value={deviceTypeId}
                onChange={(e) => setDeviceTypeId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                placeholder="请输入设备类型ID"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                SLAM地图ID
              </label>
              <input
                type="number"
                value={slamMapId}
                onChange={(e) => setSlamMapId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-black"
                placeholder="请输入SLAM地图ID"
              />
            </div>
          </div>

          {/* 错误提示 */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{error}</p>
            </div>
          )}

          {/* 结果展示 */}
          {resultImage && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">处理结果</h2>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* 左侧：信息区域 */}
                <div className="space-y-4">
                  {/* 图片信息 */}
                  {imageInfo && (
                    <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
                      <h3 className="text-lg font-medium text-gray-900 mb-2">图片信息</h3>
                      <pre className="bg-white p-4 rounded border text-base text-black overflow-x-auto">
                        {JSON.stringify(imageInfo, null, 2)}
                      </pre>
                    </div>
                  )}

                  {/* 图片尺寸信息 */}
                  {imageDimensions && (
                    <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
                      <h3 className="text-lg font-medium text-gray-900 mb-2">图片尺寸信息</h3>
                      <div className="space-y-2 text-sm text-gray-800">
                        <div>
                          <span className="font-medium">实际像素尺寸:</span> {imageInfo?.width} x {imageInfo?.height}
                        </div>
                        <div>
                          <span className="font-medium">显示尺寸:</span> {imageDimensions.display.width} x {imageDimensions.display.height}
                        </div>
                        <div>
                          <span className="font-medium">缩放比例:</span> X: {(imageInfo?.width / imageDimensions.display.width).toFixed(2)}, Y: {(imageInfo?.height / imageDimensions.display.height).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* 右侧：图片区域 */}
                <div className="space-y-4">
                  <div className="border rounded-lg p-4 bg-gray-50">
                    <h3 className="text-lg font-medium text-gray-900 mb-2">处理后的图片</h3>
                    <div className="relative">
                      <img
                        ref={imageRef}
                        src={resultImage}
                        alt="处理结果"
                        className="max-w-full h-auto rounded-lg shadow-md cursor-crosshair"
                        onMouseMove={drawingMode === 'none' ? handleImageMouseMove : handleMouseMove}
                        onClick={drawingMode === 'none' ? handleImageClick : undefined}
                        onMouseDown={handleMouseDown}
                        onMouseUp={handleMouseUp}
                      />
                      
                      {/* 鼠标位置显示 */}
                      {displayMousePosition && drawingMode === 'none' && (
                        <div
                          className="absolute bg-red-500 text-white text-xs px-2 py-1 rounded pointer-events-none"
                          style={{
                            left: displayMousePosition.x + 10,
                            top: displayMousePosition.y - 20,
                            zIndex: 10
                          }}
                        >
                          ({mousePosition?.x}, {mousePosition?.y})
                        </div>
                      )}
                      
                      {/* 使用 Canvas 绘制图形 */}
                      {imageDimensions && (
                        <canvas
                          ref={canvasRef}
                          className="absolute inset-0 w-full h-full pointer-events-none"
                          style={{ 
                            zIndex: 5,
                            width: '100%',
                            height: '100%'
                          }}
                          width={imageDimensions.display.width}
                          height={imageDimensions.display.height}
                        />
                      )}
                    </div>

                    {/* 绘图模式切换按钮 */}
                    <div className="flex gap-2 mt-4 mb-4">
                      <button
                        onClick={() => startDrawing('line')}
                        className={`px-4 py-2 rounded transition-colors ${
                          drawingMode === 'line' 
                            ? 'bg-green-600 text-white' 
                            : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                        }`}
                      >
                        虚拟墙
                      </button>
                      <button
                        onClick={() => startDrawing('rectangle')}
                        className={`px-4 py-2 rounded transition-colors ${
                          drawingMode === 'rectangle' 
                            ? 'bg-green-600 text-white' 
                            : 'bg-gray-300 text-gray-700 hover:bg-gray-400'
                        }`}
                      >
                        禁区
                      </button>
                      <button
                        onClick={stopDrawing}
                        className="px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
                      >
                        停止绘图
                      </button>
                      <button
                        onClick={() => {
                          setVirtualWalls([]);
                          setRestrictedAreas([]);
                          // 重新绘制 Canvas
                          setTimeout(() => drawOnCanvas(), 0);
                        }}
                        className="px-4 py-2 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors"
                      >
                        清空所有
                      </button>
                    </div>
                  </div>

                  {/* 坐标信息 - 移到右侧下方 */}
                  <div className="bg-gray-100 border border-gray-300 rounded-lg p-4">
                    <h3 className="text-lg font-medium text-gray-900 mb-2">坐标信息</h3>
                    <div className="space-y-2">
                      {mousePosition && (
                        <div className="text-sm text-gray-800">
                          <span className="font-medium">鼠标位置:</span> ({mousePosition.x}, {mousePosition.y})
                        </div>
                      )}
                      {selectedCoordinate && (
                        <div className="text-sm text-gray-800">
                          <span className="font-medium">选中坐标:</span> ({selectedCoordinate.x}, {selectedCoordinate.y})
                        </div>
                      )}
                      {/* 当前绘图信息 */}
                      {drawingStart && drawingEnd && (
                        <>
                          {drawingMode === 'line' && (
                            <div className="text-sm text-gray-800">
                              <span className="font-medium">虚拟墙坐标:</span> 
                              起点({drawingStart.x}, {drawingStart.y}) → 
                              终点({drawingEnd.x}, {drawingEnd.y})
                            </div>
                          )}
                          {drawingMode === 'rectangle' && (
                            <div className="text-sm text-gray-800">
                              <span className="font-medium">禁区坐标:</span> 
                              左上({Math.min(drawingStart.x, drawingEnd.x)}, {Math.min(drawingStart.y, drawingEnd.y)}) → 
                              右下({Math.max(drawingStart.x, drawingEnd.x)}, {Math.max(drawingStart.y, drawingEnd.y)})
                            </div>
                          )}
                        </>
                      )}
                      
                      {/* 已保存的虚拟墙信息 */}
                      {virtualWalls.length > 0 && (
                        <div className="text-sm text-gray-800">
                          <span className="font-medium">已保存虚拟墙 ({virtualWalls.length}):</span>
                          {virtualWalls.map((wall, index) => (
                            <div key={index} className="ml-2 text-xs">
                              墙{index + 1}: ({wall.start.x}, {wall.start.y}) → ({wall.end.x}, {wall.end.y})
                            </div>
                          ))}
                        </div>
                      )}
                      
                      {/* 已保存的禁区信息 */}
                      {restrictedAreas.length > 0 && (
                        <div className="text-sm text-gray-800">
                          <span className="font-medium">已保存禁区 ({restrictedAreas.length}):</span>
                          {restrictedAreas.map((area, index) => (
                            <div key={index} className="ml-2 text-xs">
                              禁区{index + 1}: 左上({area.topLeft.x}, {area.topLeft.y}) → 右下({area.bottomRight.x}, {area.bottomRight.y})
                            </div>
                          ))}
                        </div>
                      )}
                      {slamCoordinate && (
                        <div className="text-sm text-gray-800">
                          <span className="font-medium">移动动作结果:</span> ({slamCoordinate.x}, {slamCoordinate.y})
                        </div>
                      )}
                      
                      {/* 后端数据状态 */}
                      <div className="text-sm text-gray-800 border-t pt-2 mt-2">
                        <span className="font-medium">后端数据状态:</span>
                        <div className="ml-2 text-xs text-gray-600">
                          <div>虚拟墙: {virtualWalls.length} 个</div>
                          <div>禁区: {restrictedAreas.length} 个</div>
                          <div className="text-gray-500 mt-1">数据会在获取图片时自动加载，保存后自动刷新</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 加载状态 */}
          {isLoading && (
            <div className="text-center py-8">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <p className="mt-2 text-gray-600">正在处理文件，请稍候...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}