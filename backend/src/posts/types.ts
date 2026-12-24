export type PostRole = 'member' | 'business' | 'admin';
export interface PostView {
  id: string;
  kind: 'moment' | 'promotion';
  status: 'pending' | 'published';
  text: string;
  mine: boolean;
  createdAt: string;
  liked: boolean;
  likeCount: number;
  comments: { text: string; createdAt: string }[];
}
export interface Feed {
  role: PostRole;
  posts: PostView[];
}
export interface PostsStore {
  list(userId: string, admin: boolean): Promise<PostView[]>;
  insert(
    post: Pick<PostView, 'id' | 'kind' | 'text' | 'status'> & {
      authorId: string;
    },
  ): Promise<void>;
  approve(id: string, userId: string): Promise<boolean>;
  like(id: string, userId: string, liked: boolean): Promise<boolean>;
  comment(id: string, userId: string, text: string): Promise<boolean>;
}
