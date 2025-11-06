interface RequestOptions extends RequestInit {
    needAuth?: boolean;
}

// 统一的错误处理函数
const handleAuthError = () => {
    // 清除认证信息
    localStorage.removeItem('auth_cookie');
    localStorage.removeItem('user_id');
    localStorage.removeItem('auth_expire_time');
    // 使用 Next.js 的路由跳转
    window.location.href = '/login';
};

export async function request(url: string, options: RequestOptions = {}) {
    const { needAuth = true, ...restOptions } = options;

    // 如果需要认证，从 localStorage 获取认证信息
    let authCookie: string | null = null;
    let userId: string | null = null;

    if (needAuth) {
        authCookie = localStorage.getItem('auth_cookie');
        userId = localStorage.getItem('user_id');
    }

    const headers = new Headers({
        'Content-Type': 'application/json',
        ...(options.headers as Record<string, string> || {}),
    });

    // 在所有请求中都添加认证信息
    if (authCookie && userId) {
        headers.set('auth_cookie', authCookie);
        headers.set('user_id', userId);
    }

    const requestOptions: RequestInit = {
        ...restOptions,
        headers,
        mode: 'cors',
        cache: 'no-cache',
        redirect: 'follow',
    };

    try {
        const response = await fetch(url, requestOptions);
        console.log('response', response);

        // 处理401错误
        if (response.status === 401) {
            console.log('401');
            handleAuthError();
            throw new Error('未授权，请重新登录');
        }

        // 处理其他HTTP错误
        if (!response.ok) {
            console.log('response.ok', response.ok);
            throw new Error(`请求失败: ${response.statusText}`);
        }

        return response.json();
    } catch (error) {
        console.log('error', error);
        // 处理其他错误
        console.error('请求错误:', error);
        throw error;
    }
} 