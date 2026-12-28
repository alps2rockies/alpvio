import { type AssetResponseDto, AssetTypeEnum } from '$lib/immichFrameApi';
export const isImageAsset = (asset: AssetResponseDto) => asset.type === AssetTypeEnum.Image;
export const isVideoAsset = (asset: AssetResponseDto) => asset.type === AssetTypeEnum.Video;
export const isSupportedAsset = (asset: AssetResponseDto) =>
	isImageAsset(asset) || isVideoAsset(asset);

// The server reports sizes with the photo upright. Square photos and unknown sizes count as narrow.
export const isWideAsset = (asset: AssetResponseDto) =>
	(asset.exifInfo?.exifImageWidth ?? 0) > (asset.exifInfo?.exifImageHeight ?? 0);
export const isTallAsset = (asset: AssetResponseDto) =>
	(asset.exifInfo?.exifImageWidth ?? 0) < (asset.exifInfo?.exifImageHeight ?? 0);
