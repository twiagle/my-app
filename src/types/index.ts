export interface PaginationResponse<T> {
    total: number;
    page: number;
    page_size: number;
    total_pages: number;
    has_next: boolean;
    has_prev: boolean;
    items: T[];
}

// 房间相关类型定义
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

export interface RoomOperationResponse {
    success: boolean;
    message?: string;
    error?: string;
}