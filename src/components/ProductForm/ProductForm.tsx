'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import cn from 'clsx';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import styles from './ProductForm.module.scss';
import TextInput from '../ui/TextInput/TextInput';
import Textarea from '../ui/Textarea/Textarea';
import { Button } from '../ui/Button/Button';
import CategorySelect, { type CategorySelectOption } from '../CategorySelect/CategorySelect';
import ImgLoader from '../ImgLoader/ImgLoader';
import Switch from '../ui/Switch/Switch';
import Backlink from '@/components/Backlink/Backlink';
import ProductConditionLabel from '../ProductConditionLabel/ProductConditionLabel';
import ProductFreeBadge from '../ProductFreeBadge/ProductFreeBadge';
import { useProductCategoriesMenu } from '@/components/ProductCategoriesMenu/ProductCategoriesMenuContext';
import { formatPrice } from '@/lib/formatPrice';
import DeleteIcon from '../../../public/icons/delete.svg';
import StoreIcon from '../../../public/icons/store.svg';
import TruckIcon from '../../../public/icons/truck.svg';
import PlusIcon from '../../../public/icons/plus.svg';
import CheckmarkIcon from '../../../public/icons/checkmark.svg';
import EmptyImgIcon from '../../../public/icons/empty-img.svg';
import type { ProductCondition, ProductFormData, ProductInitialData } from '@/types/product-form';

const emptySpecification = { name: '', value: '' };

interface ProductFormSubmitResult {
  error?: string;
}

interface ProductFormProps {
  categories: CategorySelectOption[];
  initialData?: ProductInitialData;
  onSubmit?: (data: ProductFormData) => Promise<ProductFormSubmitResult | void>;
}

function isNextRedirectError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'digest' in error &&
    typeof (error as { digest?: unknown }).digest === 'string' &&
    (error as { digest: string }).digest.startsWith('NEXT_REDIRECT;')
  );
}

function getErrorMessage(error: unknown) {
  return error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
    ? error.message
    : undefined;
}

export default function ProductForm({ categories, initialData, onSubmit = async () => {} }: ProductFormProps) {
  const router = useRouter();
  const categoriesMenu = useProductCategoriesMenu();
  const isCatalogOpen = categoriesMenu?.isOpen ?? false;
  const [isUploadingImages, setIsUploadingImages] = useState(false);
  const [isRedirecting, setIsRedirecting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormData>({
    defaultValues: {
      title: initialData?.title ?? '',
      categoryId: initialData?.categoryId ?? '',
      price: initialData?.price,
      isFree: initialData ? initialData.price === 0 : false,
      condition: initialData?.condition ?? 'new',
      deliveryMethods: initialData?.deliveryMethods ?? { pickup: true, carrier: false },
      description: initialData?.description ?? '',
      imagesUrl: initialData?.imagesUrl ?? [],
      specifications: initialData?.specifications?.length ? initialData.specifications : [emptySpecification],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'specifications' });

  const watchedTitle = useWatch({ control, name: 'title' }) ?? '';
  const watchedCategoryId = useWatch({ control, name: 'categoryId' }) ?? '';
  const watchedPrice = useWatch({ control, name: 'price' });
  const isFree = useWatch({ control, name: 'isFree' }) ?? false;
  const watchedCondition: ProductCondition = useWatch({ control, name: 'condition' }) ?? 'new';
  const watchedDescription = useWatch({ control, name: 'description' }) ?? '';
  const imagesUrl = useWatch({ control, name: 'imagesUrl' }) ?? [];
  const watchedPickup = useWatch({ control, name: 'deliveryMethods.pickup' }) ?? true;
  const watchedCarrier = useWatch({ control, name: 'deliveryMethods.carrier' }) ?? false;

  const handleImagesChange = (nextImagesUrl: string[]) => {
    setValue('imagesUrl', nextImagesUrl, { shouldDirty: true, shouldValidate: true });
  };

  useEffect(() => {
    if (!initialData) return;
    reset({
      title: initialData.title,
      categoryId: initialData.categoryId ?? '',
      price: initialData.price,
      isFree: initialData.price === 0,
      condition: initialData.condition,
      deliveryMethods: initialData.deliveryMethods ?? { pickup: true, carrier: false },
      description: initialData.description,
      imagesUrl: initialData.imagesUrl,
      specifications: initialData.specifications.length ? initialData.specifications : [emptySpecification],
    });
  }, [initialData, reset]);

  useEffect(() => {
    if (isFree) setValue('price', 0, { shouldValidate: true });
  }, [isFree, setValue]);

  const selectedCategory = useMemo(
    () => categories.find((category) => category.id === watchedCategoryId),
    [categories, watchedCategoryId],
  );

  const numericPrice = typeof watchedPrice === 'number' && Number.isFinite(watchedPrice) ? watchedPrice : NaN;
  const hasValidPrice = isFree || (Number.isFinite(numericPrice) && numericPrice > 0);

  const readiness = useMemo(() => {
    const items = [
      { label: 'Фотографии (минимум 1)', done: imagesUrl.length > 0 },
      { label: 'Заголовок объявления', done: watchedTitle.trim().length > 0 },
      { label: 'Категория товара', done: watchedCategoryId.trim().length > 0 },
      { label: 'Цена или «Отдам даром»', done: hasValidPrice },
      { label: 'Описание товара', done: watchedDescription.trim().length > 0 },
      { label: 'Способ доставки', done: Boolean(watchedPickup || watchedCarrier) },
    ];
    const doneCount = items.filter((item) => item.done).length;
    return {
      items,
      percent: Math.round((doneCount / items.length) * 100),
    };
  }, [imagesUrl.length, watchedTitle, watchedCategoryId, hasValidPrice, watchedDescription, watchedPickup, watchedCarrier]);

  const submit = async (data: ProductFormData) => {
    try {
      const specifications = data.specifications
        .map(({ name, value }) => ({ name: name.trim(), value: value.trim() }))
        .filter(({ name, value }) => name || value);
      const result = await onSubmit({
        ...data,
        title: data.title.trim(),
        categoryId: data.categoryId.trim(),
        price: data.isFree ? 0 : Number(data.price),
        description: data.description.trim(),
        imagesUrl: data.imagesUrl.slice(0, 20),
        specifications,
      });
      if (result?.error) {
        setError('root.serverError', { message: result.error });
      }
    } catch (error) {
      if (isNextRedirectError(error)) {
        setIsRedirecting(true);
        return;
      }
      setError('root.serverError', { message: 'Не удалось сохранить товар. Попробуйте ещё раз.' });
    }
  };

  const isBusy = isSubmitting || isUploadingImages || isRedirecting;
  const submitLabel = initialData ? 'Сохранить изменения' : 'Добавить товар';
  const coverUrl = imagesUrl[0];

  return (
    <div className={styles.wrapper}>
      <div className={styles.header}>
        <Backlink variant="ghost" />
        <h1 className={styles.title}>
          {initialData ? 'Редактирование товара' : 'Добавление товара'}
        </h1>
      </div>

      <form
        onSubmit={(event) => {
          const formElement = event.currentTarget;
          return handleSubmit(submit, () => {
            window.requestAnimationFrame(() => {
              const firstInvalid = formElement.querySelector<HTMLElement>('[aria-invalid="true"]');
              if (firstInvalid) {
                firstInvalid.scrollIntoView({ behavior: 'smooth', block: 'center' });
                firstInvalid.focus({ preventScroll: true });
              }
            });
          })(event);
        }}
        className={styles.layout}
        noValidate
      >
        <div className={styles.main}>
          {/* Фотографии */}
          <section className={styles.card}>
            <ImgLoader
              imagesUrl={imagesUrl}
              onChange={handleImagesChange}
              onUploadingChange={setIsUploadingImages}
            />
          </section>

          {/* Основная информация */}
          <section className={styles.card}>
            <div className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>Основная информация</h2>
            </div>

            <div className={styles.fieldsStack}>
              <div className={styles.field}>
                <div className={styles.fieldRow}>
                  <label className={styles.label} htmlFor="product-title">
                    Заголовок товара<span className={styles.required}>*</span>
                  </label>
                  <span className={styles.counter}>{watchedTitle.length} / 255</span>
                </div>
                <TextInput
                  id="product-title"
                  {...register('title', {
                    required: 'Введите заголовок товара',
                    validate: (value) => value.trim().length > 0 || 'Введите заголовок товара',
                    maxLength: { value: 255, message: 'Заголовок не должен превышать 255 символов' },
                  })}
                  className={styles.input}
                  placeholder="Например: Спиннинг Shimano Zodias 2.13 м, 7–21 г"
                  errorText={getErrorMessage(errors.title)}
                  aria-invalid={Boolean(errors.title)}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="product-category">
                  Категория<span className={styles.required}>*</span>
                </label>
                <Controller
                  name="categoryId"
                  control={control}
                  rules={{
                    required: 'Выберите категорию товара',
                    validate: (value) => value.trim().length > 0 || 'Выберите категорию товара',
                  }}
                  render={({ field }) => (
                    <CategorySelect
                      id="product-category"
                      categories={categories}
                      name={field.name}
                      value={field.value}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      placeholder="Выберите категорию"
                      errorText={getErrorMessage(errors.categoryId)}
                    />
                  )}
                />
              </div>

              <div className={styles.field}>
                <span className={styles.label}>
                  Состояние товара<span className={styles.required}>*</span>
                </span>
                <div
                  className={cn(
                    styles.conditionGrid,
                    watchedCondition === 'used' && styles.conditionGrid_used,
                  )}
                  role="radiogroup"
                  aria-label="Состояние товара"
                >
                  <span className={styles.conditionThumb} aria-hidden="true" />
                  <label
                    className={cn(
                      styles.conditionCard,
                      watchedCondition === 'new' && styles.conditionCard_selected,
                    )}
                  >
                    <input
                      type="radio"
                      value="new"
                      className={styles.srOnly}
                      {...register('condition', { required: 'Выберите состояние товара' })}
                    />
                    <span className={styles.conditionDot} aria-hidden="true" />
                    <span className={styles.conditionBody}>
                      <span className={styles.conditionTitle}>Новое</span>
                      <span className={styles.conditionDesc}>
                        Не использовалось, в упаковке или с бирками
                      </span>
                    </span>
                  </label>

                  <label
                    className={cn(
                      styles.conditionCard,
                      watchedCondition === 'used' && styles.conditionCard_selected,
                    )}
                  >
                    <input
                      type="radio"
                      value="used"
                      className={styles.srOnly}
                      {...register('condition', { required: 'Выберите состояние товара' })}
                    />
                    <span className={styles.conditionDot} aria-hidden="true" />
                    <span className={styles.conditionBody}>
                      <span className={styles.conditionTitle}>Б/У</span>
                      <span className={styles.conditionDesc}>
                        Было на рыбалке, рабочее состояние
                      </span>
                    </span>
                  </label>
                </div>
                <div className={styles.conditionMobileHelper} aria-live="polite">
                  <svg
                    className={styles.conditionHelperIcon}
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                  </svg>
                  <span>
                    {watchedCondition === 'new'
                      ? 'Не использовалось, в упаковке или с бирками'
                      : 'Было на рыбалке, рабочее состояние'}
                  </span>
                </div>
                {errors.condition && (
                  <div className={styles.inlineError} role="alert">
                    {getErrorMessage(errors.condition)}
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Цена */}
          <section className={styles.card}>
            <div className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>Цена</h2>
            </div>

            <div className={styles.priceGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="product-price">
                  Цена в рублях<span className={styles.required}>*</span>
                </label>
                <div className={styles.priceInputWrap}>
                  <TextInput
                    id="product-price"
                    {...register('price', {
                      valueAsNumber: true,
                      required: 'Укажите цену',
                      min: { value: 0, message: 'Цена не может быть отрицательной' },
                      validate: (value) => Number.isInteger(value) || 'Цена должна быть целым числом',
                    })}
                    type="number"
                    min="0"
                    step="1"
                    disabled={isFree}
                    className={styles.priceInput}
                    placeholder="0"
                    errorText={getErrorMessage(errors.price)}
                    aria-invalid={Boolean(errors.price)}
                  />
                  <span className={styles.priceSuffix} aria-hidden="true">₽</span>
                </div>
              </div>

              <div className={cn(styles.freeToggleBox, isFree && styles.freeToggleBox_active)}>
                <span className={styles.freeToggleLabel}>Отдам даром</span>
                <Switch {...register('isFree')} aria-label="Отдам даром" />
              </div>
            </div>
          </section>

          {/* Описание */}
          <section className={styles.card}>
            <div className={styles.sectionHead}>
              <h2 className={styles.sectionTitle}>Описание</h2>
            </div>

            <div className={styles.field}>
              <div className={styles.fieldRow}>
                <label className={styles.label} htmlFor="product-description">
                  Описание товара<span className={styles.required}>*</span>
                </label>
                <span className={styles.counter}>{watchedDescription.length} / 10 000</span>
              </div>
              <Textarea
                id="product-description"
                {...register('description', {
                  required: 'Добавьте описание товара',
                  validate: (value) => value.trim().length > 0 || 'Добавьте описание товара',
                  maxLength: { value: 10000, message: 'Описание не должно превышать 10 000 символов' },
                })}
                placeholder="Расскажите о состоянии снасти, комплекте, особенностях и причине продажи..."
                errorText={getErrorMessage(errors.description)}
                aria-invalid={Boolean(errors.description)}
              />
              <span className={styles.hint}>
                Подробное описание помогает покупателям быстрее принять решение
              </span>
            </div>
          </section>

          {/* Характеристики */}
          <section className={styles.card}>
            <div className={styles.sectionHead}>
              <div>
                <h2 className={styles.sectionTitle}>Характеристики</h2>
                <p className={styles.sectionSubtitle}>
                  Укажите важные параметры (например, длина, тест, строй, вес)
                </p>
              </div>
              {fields.length > 0 && (
                <span
                  className={styles.specsCount}
                  aria-label={`Количество характеристик: ${fields.length}`}
                >
                  {fields.length}
                </span>
              )}
            </div>

            <div className={styles.specsList}>
              {fields.map((field, index) => (
                <div className={styles.specRow} key={field.id}>
                  <span className={styles.specCardLabel}>
                    Характеристика #{index + 1}
                  </span>
                  <TextInput
                    {...register(`specifications.${index}.name`, {
                      validate: (value, formValues) => {
                        const other = formValues.specifications[index].value.trim();
                        return (!value.trim() && !other) || value.trim().length > 0 || 'Введите название параметра';
                      },
                    })}
                    className={cn(styles.input, styles.specNameInput)}
                    placeholder="Название параметра"
                    errorText={getErrorMessage(errors.specifications?.[index]?.name)}
                    aria-invalid={Boolean(errors.specifications?.[index]?.name)}
                  />
                  <TextInput
                    {...register(`specifications.${index}.value`, {
                      validate: (value, formValues) => {
                        const other = formValues.specifications[index].name.trim();
                        return (!value.trim() && !other) || value.trim().length > 0 || 'Введите значение параметра';
                      },
                    })}
                    className={cn(styles.input, styles.specValueInput)}
                    placeholder="Значение параметра"
                    errorText={getErrorMessage(errors.specifications?.[index]?.value)}
                    aria-invalid={Boolean(errors.specifications?.[index]?.value)}
                  />
                  <Button
                    type="button"
                    view="secondary"
                    className={styles.specDeleteButton}
                    onClick={() => remove(index)}
                    aria-label="Удалить характеристику"
                  >
                    <DeleteIcon className={styles.specDeleteIcon} aria-hidden="true" />
                    <span className={styles.specDeleteText}>Удалить</span>
                  </Button>
                </div>
              ))}
            </div>

            <div className={styles.specsFooter}>
              <Button
                type="button"
                view="muted"
                className={styles.addSpecButton}
                onClick={() => append(emptySpecification)}
              >
                <PlusIcon className={styles.addSpecIcon} aria-hidden="true" />
                <span>Добавить характеристику</span>
              </Button>
            </div>
          </section>

          {/* Условия доставки */}
          <section className={styles.card}>
            <div className={styles.sectionHead}>
              <div>
                <h2 className={styles.sectionTitle}>Условия доставки</h2>
                <p className={styles.sectionSubtitle}>
                  Выберите удобные способы передачи товара покупателю
                </p>
              </div>
            </div>

            <div className={styles.deliveryList}>
              <div
                className={cn(
                  styles.deliveryCard,
                  watchedPickup && styles.deliveryCard_enabled,
                )}
              >
                <div className={styles.deliveryIconWrap}>
                  <StoreIcon className={styles.deliveryIcon} aria-hidden="true" />
                </div>
                <div className={styles.deliveryInfo}>
                  <div className={styles.deliveryTitle}>Самовывоз</div>
                  <div className={styles.deliveryText}>
                    Передача товара в указанное время и место при личной встрече
                  </div>
                </div>
                <Switch
                  {...register('deliveryMethods.pickup')}
                  className={styles.deliverySwitch}
                  aria-label="Самовывоз"
                />
              </div>

              <div
                className={cn(
                  styles.deliveryCard,
                  watchedCarrier && styles.deliveryCard_enabled,
                )}
              >
                <div className={styles.deliveryIconWrap}>
                  <TruckIcon className={styles.deliveryIcon} aria-hidden="true" />
                </div>
                <div className={styles.deliveryInfo}>
                  <div className={styles.deliveryTitle}>Транспортной компанией</div>
                  <div className={styles.deliveryText}>
                    Используйте этот вариант, если готовы отправить товар в другой город
                  </div>
                </div>
                <Switch
                  {...register('deliveryMethods.carrier')}
                  className={styles.deliverySwitch}
                  aria-label="Транспортной компанией"
                />
              </div>
            </div>
          </section>

          {errors.root?.serverError && (
            <div className={styles.serverError} role="alert">
              {getErrorMessage(errors.root.serverError)}
            </div>
          )}

          {/* Мобильная и планшетная панель действий (видна, когда сайдбар скрыт) */}
          <div
            className={cn(
              styles.mobileActions,
              isCatalogOpen && styles.mobileActions_hidden,
            )}
          >
            <div
              className={styles.mobileActionsPanel}
              role="region"
              aria-label="Действия с формой товара"
            >
              <Button
                view="positive"
                type="submit"
                className={cn(styles.submitButton, styles.mobileSubmitButton)}
                isLoading={isBusy}
              >
                <CheckmarkIcon className={styles.mobileSubmitIcon} aria-hidden="true" />
                <span>{submitLabel}</span>
              </Button>
              <Button
                view="muted"
                type="button"
                className={cn(styles.cancelButton, styles.mobileCancelButton)}
                onClick={() => router.back()}
                disabled={isBusy}
              >
                Отмена
              </Button>
            </div>
          </div>
        </div>

        {/* Правый sticky-сайдбар (только десктоп) */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarCard}>
            <div className={styles.sidebarEyebrow}>Превью в каталоге</div>
            <div className={styles.previewTile}>
              <div className={styles.previewMedia}>
                {coverUrl ? (
                  <Image
                    src={coverUrl}
                    alt={watchedTitle.trim() || 'Превью товара'}
                    fill
                    sizes="320px"
                    className={styles.previewImg}
                    unoptimized={coverUrl.startsWith('blob:')}
                  />
                ) : (
                  <EmptyImgIcon className={styles.previewEmptyIcon} aria-hidden="true" />
                )}
                <div className={styles.previewTopBadges}>
                  <ProductConditionLabel condition={watchedCondition} />
                </div>
              </div>

              <div className={styles.previewBody}>
                <h3 className={styles.previewTitle}>
                  {watchedTitle.trim() || 'Заголовок вашего объявления'}
                </h3>
                <div className={styles.previewCategory}>
                  {selectedCategory?.name ?? 'Категория не выбрана'}
                </div>
                <div className={styles.previewPriceRow}>
                  {isFree || numericPrice === 0 ? (
                    <ProductFreeBadge size="sm" />
                  ) : Number.isFinite(numericPrice) && numericPrice > 0 ? (
                    <span className={styles.previewPrice}>
                      {formatPrice(Math.trunc(numericPrice))} ₽
                    </span>
                  ) : (
                    <span className={styles.previewPriceEmpty}>Цена не указана</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className={styles.sidebarCard}>
            <div className={styles.readinessHeader}>
              <span className={styles.readinessTitle}>Готовность объявления</span>
              <span className={styles.readinessPercent}>{readiness.percent}%</span>
            </div>
            <div className={styles.progressTrack} aria-hidden="true">
              <div
                className={styles.progressFill}
                style={{ width: `${readiness.percent}%` }}
              />
            </div>

            <ul className={styles.checklist}>
              {readiness.items.map((item) => (
                <li
                  key={item.label}
                  className={cn(styles.checklistItem, item.done && styles.checklistItem_done)}
                >
                  <span className={styles.checklistDot} aria-hidden="true">
                    {item.done && <CheckmarkIcon className={styles.checklistIcon} />}
                  </span>
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>

            <div className={styles.sidebarActions}>
              <Button
                view="positive"
                type="submit"
                className={styles.submitButton}
                isLoading={isBusy}
              >
                {submitLabel}
              </Button>
              <Button
                view="muted"
                type="button"
                className={styles.cancelButton}
                onClick={() => router.back()}
                disabled={isBusy}
              >
                Отмена
              </Button>
            </div>
          </div>
        </aside>
      </form>
    </div>
  );
}
