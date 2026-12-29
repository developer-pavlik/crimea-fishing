'use client';

import {
    useEffect,
    useId,
    useRef,
    useState,
    type ChangeEvent,
    type DragEvent,
} from 'react';
import Image from 'next/image';
import cn from 'clsx';
import {
    closestCenter,
    DndContext,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import {
    arrayMove,
    rectSortingStrategy,
    SortableContext,
    sortableKeyboardCoordinates,
    useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import styles from './ImgLoader.module.scss';
import { Button } from '../ui/Button/Button';
import UploadIcon from '../../../public/icons/upload.svg';
import PlusIcon from '../../../public/icons/plus.svg';
import DeleteIcon from '../../../public/icons/delete.svg';
import LoaderIcon from '../../../public/icons/loader.svg';

interface ImgLoaderProps {
    imagesUrl?: string[];
    onChange?: (imagesUrl: string[]) => void;
    onUploadingChange?: (isUploading: boolean) => void;
}

type ImageStatus = 'loading' | 'loaded' | 'error';

interface PendingImage {
    id: string;
    previewUrl: string;
    status: ImageStatus;
    uploadedUrl?: string;
    error?: string;
}

type ImageUploadResult =
    | { success: true; url: string; displayUrl: string }
    | { success: false; error: string };

interface ImageUploadResponse {
    images?: ImageUploadResult[];
    error?: string;
}

interface FileTypeError {
    id: string;
    message: string;
}

const MAX_IMAGES = 20;
const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

interface SortablePhotoTileProps {
    url: string;
    index: number;
    onMakeCover: (index: number) => void;
    onDelete: (url: string) => void;
}

function SortablePhotoTile({
    url,
    index,
    onMakeCover,
    onDelete,
}: SortablePhotoTileProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: url });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    const isCover = index === 0;

    return (
        <div
            ref={setNodeRef}
            style={style}
            className={cn(
                styles.tile,
                isCover && styles.tile_cover,
                isDragging && styles.tile_dragging,
            )}
            {...attributes}
            {...listeners}
        >
            <Image
                className={styles.tileImg}
                src={url}
                fill
                sizes="(max-width: 768px) 33vw, 140px"
                alt={`Изображение товара ${index + 1}`}
                unoptimized={url.startsWith('blob:')}
                draggable={false}
            />

            {isCover ? (
                <span className={styles.coverBadge}>Обложка</span>
            ) : (
                <button
                    type="button"
                    className={styles.makeCoverButton}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                        e.stopPropagation();
                        onMakeCover(index);
                    }}
                >
                    На обложку
                </button>
            )}

            <button
                type="button"
                className={styles.deleteButton}
                aria-label={`Удалить изображение ${index + 1}`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                    e.stopPropagation();
                    onDelete(url);
                }}
            >
                <DeleteIcon className={styles.deleteIcon} />
            </button>
        </div>
    );
}

const ImgLoader = ({ imagesUrl = [], onChange, onUploadingChange }: ImgLoaderProps) => {
    const dndId = useId();
    const fileInputRef = useRef<HTMLInputElement>(null);
    const objectUrlsRef = useRef<string[]>([]);
    const imagesUrlRef = useRef(imagesUrl);
    const uploadingCountRef = useRef(0);
    const dragCounterRef = useRef(0);

    const [pendingImages, setPendingImages] = useState<PendingImage[]>([]);
    const [fileTypeError, setFileTypeError] = useState<FileTypeError | null>(null);
    const [isFileDragging, setIsFileDragging] = useState(false);

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 6 },
        }),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        }),
    );

    useEffect(() => {
        imagesUrlRef.current = imagesUrl;
    }, [imagesUrl]);

    useEffect(() => () => {
        objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    useEffect(() => {
        if (!fileTypeError) return;
        const timeoutId = window.setTimeout(() => setFileTypeError(null), 7000);
        return () => window.clearTimeout(timeoutId);
    }, [fileTypeError]);

    const updateUploadingState = (isUploading: boolean) => {
        if (isUploading) {
            uploadingCountRef.current += 1;
            if (uploadingCountRef.current === 1) onUploadingChange?.(true);
            return;
        }
        uploadingCountRef.current = Math.max(0, uploadingCountRef.current - 1);
        if (uploadingCountRef.current === 0) onUploadingChange?.(false);
    };

    const activePendingImages = pendingImages.filter(
        (image) => image.status !== 'loaded' || !image.uploadedUrl || !imagesUrl.includes(image.uploadedUrl),
    );

    const processFiles = async (selectedFiles: File[]) => {
        if (selectedFiles.length === 0) return;

        const files = selectedFiles.filter((file) => ACCEPTED_IMAGE_TYPES.includes(file.type));

        if (files.length < selectedFiles.length) {
            setFileTypeError({
                id: crypto.randomUUID(),
                message: 'Можно загружать только файлы JPG, JPEG, PNG или WEBP.',
            });
        }

        const currentTotal = imagesUrlRef.current.length + activePendingImages.length;
        const availableSlots = Math.max(0, MAX_IMAGES - currentTotal);
        const filesToUpload = files.slice(0, availableSlots);

        if (filesToUpload.length < files.length) {
            setFileTypeError({
                id: crypto.randomUUID(),
                message: `Можно добавить не более ${MAX_IMAGES} изображений.`,
            });
        }

        if (filesToUpload.length === 0) return;

        const newImages: PendingImage[] = filesToUpload.map((file) => {
            const previewUrl = URL.createObjectURL(file);
            objectUrlsRef.current.push(previewUrl);
            return {
                id: crypto.randomUUID(),
                previewUrl,
                status: 'loading',
            };
        });

        setPendingImages((current) => [...current, ...newImages]);
        updateUploadingState(true);

        const updateImageStatus = (
            id: string,
            status: ImageStatus,
            details: { error?: string; uploadedUrl?: string } = {},
        ) => {
            setPendingImages((current) =>
                current.map((image) =>
                    image.id === id ? { ...image, status, ...details } : image,
                ),
            );
        };

        try {
            await Promise.all(
                filesToUpload.map(async (file, index) => {
                    const imageId = newImages[index].id;
                    const formData = new FormData();
                    formData.append('images', file);

                    try {
                        const response = await fetch('/api/image-upload', {
                            method: 'POST',
                            body: formData,
                        });
                        const result = (await response.json()) as ImageUploadResponse;
                        const uploadResult = result.images?.[0];

                        if (response.ok && uploadResult?.success) {
                            updateImageStatus(imageId, 'loaded', { uploadedUrl: uploadResult.url });
                            const nextImages = [...imagesUrlRef.current, uploadResult.url]
                                .filter((url, idx, all) => all.indexOf(url) === idx)
                                .slice(0, MAX_IMAGES);
                            imagesUrlRef.current = nextImages;
                            onChange?.(nextImages);
                        } else {
                            const error =
                                uploadResult && !uploadResult.success
                                    ? uploadResult.error
                                    : result.error ?? `Ошибка загрузки: ${response.status}`;
                            updateImageStatus(imageId, 'error', { error });
                        }
                    } catch {
                        updateImageStatus(imageId, 'error', {
                            error: 'Не удалось связаться с сервером загрузки',
                        });
                    }
                }),
            );
        } finally {
            updateUploadingState(false);
        }
    };

    const handleFilesChange = async (event: ChangeEvent<HTMLInputElement>) => {
        const selectedFiles = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = '';
        await processFiles(selectedFiles);
    };

    const isExternalFileDrag = (event: DragEvent) =>
        Array.from(event.dataTransfer?.types ?? []).includes('Files');

    const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
        if (!isExternalFileDrag(event)) return;
        event.preventDefault();
        dragCounterRef.current += 1;
        setIsFileDragging(true);
    };

    const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
        if (!isExternalFileDrag(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
    };

    const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
        if (!isExternalFileDrag(event)) return;
        event.preventDefault();
        dragCounterRef.current = Math.max(0, dragCounterRef.current - 1);
        if (dragCounterRef.current === 0) {
            setIsFileDragging(false);
        }
    };

    const handleDrop = async (event: DragEvent<HTMLDivElement>) => {
        if (!isExternalFileDrag(event)) return;
        event.preventDefault();
        dragCounterRef.current = 0;
        setIsFileDragging(false);
        const droppedFiles = Array.from(event.dataTransfer?.files ?? []);
        await processFiles(droppedFiles);
    };

    const handleDeleteUploaded = (targetUrl: string) => {
        const nextImages = imagesUrl.filter((url) => url !== targetUrl);
        imagesUrlRef.current = nextImages;
        onChange?.(nextImages);
    };

    const handleDeletePending = (id: string) => {
        const target = pendingImages.find((image) => image.id === id);
        if (target) {
            URL.revokeObjectURL(target.previewUrl);
        }
        setPendingImages((current) => current.filter((image) => image.id !== id));
    };

    const handleMakeCover = (index: number) => {
        if (index <= 0 || index >= imagesUrl.length) return;
        const nextImages = arrayMove(imagesUrl, index, 0);
        imagesUrlRef.current = nextImages;
        onChange?.(nextImages);
    };

    const handleSortEnd = (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id) return;
        const oldIndex = imagesUrl.indexOf(String(active.id));
        const newIndex = imagesUrl.indexOf(String(over.id));
        if (oldIndex === -1 || newIndex === -1) return;
        const nextImages = arrayMove(imagesUrl, oldIndex, newIndex);
        imagesUrlRef.current = nextImages;
        onChange?.(nextImages);
    };

    const handleClearImages = () => {
        pendingImages.forEach((image) => URL.revokeObjectURL(image.previewUrl));
        setPendingImages([]);
        imagesUrlRef.current = [];
        onChange?.([]);
    };

    const totalCount = imagesUrl.length + activePendingImages.length;

    return (
        <div
            className={cn(styles.imgLoader, isFileDragging && styles.imgLoader_dragging)}
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
        >
            <div className={styles.header}>
                <div className={styles.headerText}>
                    <h3 className={styles.title}>Фотографии товара</h3>
                    <p className={styles.subtitle}>
                        Первое фото станет обложкой в каталоге · перетаскивайте для смены порядка (JPG, PNG, WEBP)
                    </p>
                </div>
                <div className={styles.headerActions}>
                    <span className={styles.counter}>
                        {imagesUrl.length} / {MAX_IMAGES}
                    </span>
                    {totalCount > 0 && (
                        <Button
                            view="negative-outline"
                            type="button"
                            className={styles.clearButton}
                            onClick={handleClearImages}
                        >
                            Удалить все
                        </Button>
                    )}
                </div>
            </div>

            {totalCount === 0 ? (
                <div
                    role="button"
                    tabIndex={0}
                    className={cn(styles.dropzone, isFileDragging && styles.dropzone_active)}
                    onClick={() => fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            fileInputRef.current?.click();
                        }
                    }}
                >
                    <div className={styles.dropzoneLeft}>
                        <div className={styles.dropzoneIconWrapper}>
                            <UploadIcon className={styles.dropzoneIcon} aria-hidden="true" />
                        </div>
                        <div className={styles.dropzoneCopy}>
                            <div className={styles.dropzoneTitle}>
                                Перетащите фото сюда или выберите файлы
                            </div>
                            <div className={styles.dropzoneHint}>
                                До {MAX_IMAGES} фотографий · объявления с качественными фото продаются быстрее
                            </div>
                        </div>
                    </div>
                    <Button
                        type="button"
                        className={styles.dropzoneButton}
                        onClick={(e) => {
                            e.stopPropagation();
                            fileInputRef.current?.click();
                        }}
                    >
                        <PlusIcon className={styles.plusIcon} aria-hidden="true" />
                        <span>Выбрать фото</span>
                    </Button>
                </div>
            ) : (
                <DndContext
                    id={dndId}
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleSortEnd}
                >
                    <SortableContext items={imagesUrl} strategy={rectSortingStrategy}>
                        <div className={styles.grid}>
                            {imagesUrl.map((url, index) => (
                                <SortablePhotoTile
                                    key={url}
                                    url={url}
                                    index={index}
                                    onMakeCover={handleMakeCover}
                                    onDelete={handleDeleteUploaded}
                                />
                            ))}

                            {activePendingImages.map((image, index) => (
                                <div className={cn(styles.tile, styles.tile_pending)} key={image.id}>
                                    <Image
                                        className={styles.tileImg}
                                        src={image.previewUrl}
                                        fill
                                        sizes="(max-width: 768px) 33vw, 140px"
                                        alt={`Загрузка изображения ${index + 1}`}
                                        unoptimized
                                    />
                                    <div className={styles.statusOverlay}>
                                        {image.status === 'loading' ? (
                                            <LoaderIcon className={styles.loader} />
                                        ) : (
                                            <div className={styles.errorBadge} title={image.error}>
                                                !
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className={styles.deleteButton}
                                        aria-label="Удалить изображение"
                                        onClick={() => handleDeletePending(image.id)}
                                    >
                                        <DeleteIcon className={styles.deleteIcon} />
                                    </button>
                                </div>
                            ))}

                            {totalCount < MAX_IMAGES && (
                                <button
                                    type="button"
                                    className={styles.addTile}
                                    onClick={() => fileInputRef.current?.click()}
                                >
                                    <PlusIcon className={styles.addTileIcon} aria-hidden="true" />
                                    <span>Добавить</span>
                                </button>
                            )}
                        </div>
                    </SortableContext>
                </DndContext>
            )}

            <input type="hidden" name="imgUrls" value={JSON.stringify(imagesUrl)} readOnly />
            <input
                ref={fileInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                multiple
                hidden
                onChange={handleFilesChange}
            />

            {fileTypeError && (
                <div role="alert" className={styles.globalError}>
                    {fileTypeError.message}
                </div>
            )}
        </div>
    );
};

export default ImgLoader;
