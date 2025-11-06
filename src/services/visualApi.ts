const API_BASE_URL = "http://127.0.0.1:8000";

export interface SplitMapResponse {
  success: boolean;
  imageUrl?: string;
  error?: string;
  imageFormat?: string;
  roomCoordinates?: any;
  imageInfo?: {
    width: number;
    height: number;
    resolution: string;
    origin: number;
    roomCount: number;
  };
}

export interface VisualCoordinate {
  x_visual: number;
  y_visual: number;
}

export interface SlamCoordinate {
  x_slam: number;
  y_slam: number;
}

export interface GetMapParams {
  deviceId: string;
  deviceTypeId?: string;
  slamMapId?: number;
}

export interface SlamMapMoveActionParams {
  visualCoordinate: VisualCoordinate;
  deviceId: string;
  deviceTypeId: string;
  slamMapId: number;
}

export interface VirtualWallCoordinates {
  x_start_pixel: number;
  y_start_pixel: number;
  x_end_pixel: number;
  y_end_pixel: number;
}

export interface SetBlockersRequest {
  slam_map_id?: number;
  virtual_wall_coordinates?: VirtualWallCoordinates[];
  no_go_areas?: VirtualWallCoordinates[];
}

export interface GetBlockersRequest {
  slam_map_id?: number;
}

export interface BlockersResponse {
  virtual_walls?: number[][];  // 虚拟墙坐标列表，每个元素为 [x1, y1, x2, y2]
  no_go_areas?: number[][];    // 禁行区域坐标列表，每个元素为 [x1, y1, x2, y2]
}

export interface LinePoints {
  start_x: number;
  start_y: number;
  end_x: number;
  end_y: number;
}

export interface MergeRoomRequest {
  slam_map_id: number;
  room_ids: number[];
}

export interface SplitRoomRequest {
  slam_map_id: number;
  line_points: LinePoints;
}

export const uploadFilesForSplitMap = async (
  imageFile: File,
  yamlFile: File
): Promise<SplitMapResponse> => {
  try {
    const formData = new FormData();
    formData.append('image_file', imageFile);
    formData.append('yaml_file', yamlFile);

    const response = await fetch(`${API_BASE_URL}/split_map`, {
      method: 'POST',
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // 解析JSON响应
    const data = await response.json();

    if (data.status === 'success' && data.image) {
      // 将base64图片数据转换为可显示的URL
      const imageUrl = `data:${data.image_format};base64,${data.image}`;

      return {
        success: true,
        imageUrl,
        imageFormat: data.image_format,
        roomCoordinates: data.room_coordinates,
        imageInfo: data.image_info,
      };
    } else {
      throw new Error(data.message || '处理失败');
    }
  } catch (error) {
    console.error('上传文件失败:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知错误',
    };
  }
};

export const getMap = async (params: GetMapParams): Promise<SplitMapResponse> => {
  try {
    // 构建 headers，只包含有值的字段
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
    };

    if (params.deviceTypeId) {
      headers['Device-Type-Id'] = params.deviceTypeId;
    }

    const response = await fetch(`${API_BASE_URL}/get_map`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        slam_map_id: params.slamMapId,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // 解析JSON响应
    const data = await response.json();

    if (data.status === 'success' && data.image) {
      // 将base64图片数据转换为可显示的URL
      const imageUrl = `data:${data.image_format};base64,${data.image}`;

      return {
        success: true,
        imageUrl,
        imageFormat: data.image_format,
        roomCoordinates: data.room_coordinates,
        imageInfo: data.image_info,
      };
    } else {
      throw new Error(data.message || '处理失败');
    }
  } catch (error) {
    console.error('获取地图失败:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : '未知错误',
    };
  }
};

export const slamMapMoveAction = async (params: SlamMapMoveActionParams): Promise<SlamCoordinate> => {
  try {
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
    };

    if (params.deviceTypeId) {
      headers['Device-Type-Id'] = params.deviceTypeId;
    }

    const body: { [key: string]: number } = {
      x_visual: params.visualCoordinate.x_visual,
      y_visual: params.visualCoordinate.y_visual,
    };

    if (params.slamMapId) {
      body['slam_map_id'] = params.slamMapId;
    }

    const response = await fetch(`${API_BASE_URL}/slam_map_move_action`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('移动动作失败:', error);
    throw error;
  }
};

export const convertToSlamCoordinate = async (
  visualCoordinate: VisualCoordinate,
  deviceId: string,
  deviceTypeId?: string
): Promise<SlamCoordinate> => {
  try {
    // 构建 headers
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': deviceId,
    };

    if (deviceTypeId) {
      headers['Device-Type-Id'] = deviceTypeId;
    }

    const response = await fetch(`${API_BASE_URL}/convert_to_slam_coordinate`, {
      method: 'POST',
      headers,
      body: JSON.stringify(visualCoordinate),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('转换坐标失败:', error);
    throw error;
  }
};

export const setBlockers = async (params: SetBlockersRequest & { deviceId: string; deviceTypeId?: string }): Promise<any> => {
  try {
    // 构建 headers
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
    };

    if (params.deviceTypeId) {
      headers['Device-Type-Id'] = params.deviceTypeId;
    }

    const response = await fetch(`${API_BASE_URL}/set_blockers`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        slam_map_id: params.slam_map_id,
        virtual_wall_coordinates: params.virtual_wall_coordinates,
        no_go_areas: params.no_go_areas,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('设置障碍物失败:', error);
    throw error;
  }
};

export const getBlockers = async (params: GetBlockersRequest & { deviceId: string; deviceTypeId?: string }): Promise<BlockersResponse> => {
  try {
    // 构建 headers
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
    };

    if (params.deviceTypeId) {
      headers['Device-Type-Id'] = params.deviceTypeId;
    }

    const response = await fetch(`${API_BASE_URL}/get_blockers`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        slam_map_id: params.slam_map_id,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('获取障碍物失败:', error);
    throw error;
  }
};

export const buildSlamMap = async (params: { deviceId: string; deviceTypeId: string }): Promise<any> => {
  try {
    // 构建 headers
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
      'Device-Type-Id': params.deviceTypeId,
    };

    const response = await fetch(`${API_BASE_URL}/build_slam_map`, {
      method: 'POST',
      headers,
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('构建SLAM地图失败:', error);
    throw error;
  }
};

export const mergeRoom = async (params: MergeRoomRequest & { deviceId: string; deviceTypeId: string }): Promise<any> => {
  try {
    // 构建 headers
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
      'Device-Type-Id': params.deviceTypeId,
    };

    const response = await fetch(`${API_BASE_URL}/merge_room`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        slam_map_id: params.slam_map_id,
        room_ids: params.room_ids,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('合并房间失败:', error);
    throw error;
  }
};

export const splitRoom = async (params: SplitRoomRequest & { deviceId: string; deviceTypeId: string }): Promise<any> => {
  try {
    // 构建 headers
    const headers: { [key: string]: string } = {
      'Content-Type': 'application/json',
      'Device-Id': params.deviceId,
      'Device-Type-Id': params.deviceTypeId,
    };

    const response = await fetch(`${API_BASE_URL}/split_room`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        slam_map_id: params.slam_map_id,
        line_points: params.line_points,
      }),
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error('分割房间失败:', error);
    throw error;
  }
};