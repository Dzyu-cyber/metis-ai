export interface ProductReview {
    id: number;
    reviewerName: string;
    rating: number;
    comment: string;
    createdAt: string;
    updatedAt: string;
    isOwner: boolean;
}