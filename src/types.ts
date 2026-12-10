export interface Task {
    id: string | number;
    title: string;
    description?: string;
    user?: {
        id: number;
    } | null;
    completed: boolean;
    created_at: string;
    updated_at: string;
    completed_at?: string | null;
}

export interface TodoPage {
    count: number;
    next: string | null;
    previous: string | null;
    results: Task[];
}

export interface Article {
    id: number;
    title: string;
    description: string;
    journalist: {
        id: number;
        url: string;
        name: string;
    };
    body: string;
    published_date: string;
    active: boolean;
    created_at: string;
    updated_at: string;
}


export interface User {
    id: number;
    username: string;
    email: string;
    phone_number: string;
    phone_verified: boolean;
    is_staff?: boolean;
    first_name: string;
    last_name: string;
    profile?: UserProfile | null;
}

export interface UserProfile {
    id?: number;
    url?: string;
    city?: string;
    bibiography?: string;
    avarter?: string | null;
}

export interface RegisterDetails {
    username: string;
    email: string;
    phone_number: string;
    password1: string;
    password2: string;
}

export type TaskFilter = "All" | "Todo" | "Done"