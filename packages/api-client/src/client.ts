import createClient, { type Middleware } from 'openapi-fetch';
import { ApiError } from './errors';
import type { components, paths } from './schema';

export type TPublicBrand = components['schemas']['PublicBrandDto'];
export type THealth = components['schemas']['HealthDto'];
export type TMe = components['schemas']['MeDto'];
export type TAuthResult = components['schemas']['AuthResultDto'];
export type TAddress = components['schemas']['AddressDto'];
export type TAddressInput = components['schemas']['AddressInputDto'];
export type TOnboarding = components['schemas']['OnboardingDto'];
export type TSession = components['schemas']['SessionDto'];
export type TStaffMember = components['schemas']['StaffMemberDto'];
export type TRole = components['schemas']['RoleDto'];
export type TCity = components['schemas']['CityDto'];
type TSchemas = components['schemas'];
export type TIngredientSummary = TSchemas['IngredientSummaryDto'];
export type TIngredientDetail = TSchemas['IngredientDetailDto'];
export type TIngredientCategory = TSchemas['IngredientCategoryDto'];
export type TExclusionTile = TSchemas['ExclusionTileDto'];
export type TIngredientOffer = TSchemas['IngredientOfferDto'];
export type TNutrition = TSchemas['NutritionDto'];
export type TNutritionTargets = TSchemas['NutritionTargetsDto'];
export type TSaveNutritionProfile = TSchemas['SaveNutritionProfileDto'];
export type TNutritionRecommendation = TSchemas['NutritionRecommendationDto'];
export type THousehold = TSchemas['HouseholdDto'];
export type THouseholdPerson = TSchemas['HouseholdPersonDto'];
export type THouseholdClaimInfo = TSchemas['HouseholdClaimInfoDto'];
export type TCopyPart = TSchemas['CopyHouseholdDataDto']['parts'][number];
export type TGroupCheckout = TSchemas['GroupCheckoutDto'];
export type TIngredientOption = TSchemas['IngredientOptionDto'];
export type TAllergen = TSchemas['AllergenDto'];
export type TNutrientDefinition = TSchemas['NutrientDefinitionDto'];
export type TSupplier = TSchemas['SupplierDto'];
export type TSupplierDetail = TSchemas['SupplierDetailDto'];
export type TSupplierItem = TSchemas['SupplierItemDto'];
export type TSupplierContact = TSchemas['SupplierContactDto'];
export type TPackaging = TSchemas['PackagingDto'];
export type TRecipeSummary = TSchemas['RecipeSummaryDto'];
export type TRecipeDetail = TSchemas['RecipeDetailDto'];
export type TRecipeVersion = TSchemas['RecipeVersionDto'];
export type TRecipeAnalysis = TSchemas['RecipeAnalysisDto'];
export type TSaveDraft = TSchemas['SaveDraftDto'];
export type TSubRecipeOption = TSchemas['SubRecipeOptionDto'];
export type TFoodProfile = TSchemas['FoodProfileDto'];
export type TKitchen = TSchemas['KitchenDto'];
export type TKitchenSafety = TSchemas['KitchenSafetyDto'];
export type TAllergenControl = TSchemas['AllergenControlDto'];
export type TRecipeValidation = TSchemas['RecipeValidationDto'];
export type TMealSlot = TSchemas['MealSlotDto'];
export type TProgram = TSchemas['ProgramDto'];
export type TMenuCycleSummary = TSchemas['MenuCycleSummaryDto'];
export type TMenuCycleDetail = TSchemas['MenuCycleDetailDto'];
export type TMenuOptionAdmin = TSchemas['MenuOptionAdminDto'];
export type TMenuDayAdmin = TSchemas['MenuDayAdminDto'];
export type TPublishCheck = TSchemas['PublishCheckDto'];
export type TMenuRecipeOption = TSchemas['MenuRecipeOptionDto'];
export type TMenuOption = TSchemas['MenuOptionDto'];
export type TMenuDay = TSchemas['MenuDayDto'];
export type TMenuSlot = TSchemas['MenuSlotDto'];
export type TPublicMenu = TSchemas['PublicMenuDto'];
export type TCustomerMenu = TSchemas['CustomerMenuDto'];
export type TOptionEligibility = TSchemas['OptionEligibilityDto'];
export type TProfileSafety = TSchemas['ProfileSafetyDto'];
export type TPackage = TSchemas['PackageDto'];
export type TSavePackage = TSchemas['SavePackageDto'];
export type TDuration = TSchemas['DurationDto'];
export type TServiceArea = TSchemas['ServiceAreaDto'];
export type TDeliverySettings = TSchemas['DeliverySettingsDto'];
export type TDeliveryPeriod = TSchemas['DeliveryPeriodDto'];
export type TDeliveryWindow = TSchemas['DeliveryWindowDto'];
export type TDeliveryModeSetting = TSchemas['DeliveryModeSettingDto'];
export type TCostAssumption = TSchemas['CostAssumptionDto'];
export type TCreateCostAssumption = TSchemas['CreateCostAssumptionDto'];
export type TMargin = TSchemas['MarginDto'];
export type TPackagePrice = TSchemas['PackagePriceDto'];
export type TPackagePriceInput = TSchemas['PackagePriceInputDto'];
export type TPriceBookSummary = TSchemas['PriceBookSummaryDto'];
export type TPriceBookDetail = TSchemas['PriceBookDetailDto'];
export type TPromotion = TSchemas['PromotionDto'];
export type TAnnouncement = TSchemas['AnnouncementDto'];
export type TSaveAnnouncement = TSchemas['SaveAnnouncementDto'];
export type TLegalDocument = TSchemas['LegalDocumentDto'];
export type TLegalDocumentSummary = TSchemas['LegalDocumentSummaryDto'];
export type TLegalStatus = TSchemas['LegalStatusDto'];
export type TLegalRequirement = TSchemas['LegalRequirementDto'];
export type TLegalAcceptanceItem = TSchemas['LegalAcceptanceItemDto'];
export type TAdminLegalVersion = TSchemas['AdminLegalVersionDto'];
export type TSaveLegalDraft = TSchemas['SaveLegalDraftDto'];
export type TCreateLegalDraft = TSchemas['CreateLegalDraftDto'];
export type TLegalStats = TSchemas['LegalStatsDto'];
export type TConsentConfigDto = TSchemas['ConsentConfigDto'];
export type TConsentReceipt = TSchemas['ConsentReceiptDto'];
export type TRecordConsent = TSchemas['RecordConsentDto'];
export type TCookieCategoryAdmin = TSchemas['CookieCategoryAdminDto'];
export type TCookieDefinitionAdmin = TSchemas['CookieDefinitionAdminDto'];
export type TSaveCookieDefinition = TSchemas['SaveCookieDefinitionDto'];
export type TConsentDraft = TSchemas['ConsentDraftDto'];
export type TConsentRevision = TSchemas['ConsentRevisionDto'];
export type TConsentRevisionDetail = TSchemas['ConsentRevisionDetailDto'];
export type TConsentStats = TSchemas['ConsentStatsDto'];
export type TActiveBanner = TSchemas['ActiveBannerDto'];
export type TSavePromotion = TSchemas['SavePromotionDto'];
export type TPlanOptions = TSchemas['PlanOptionsDto'];
export type TPlanPackage = TSchemas['PlanPackageDto'];
export type TPlanMode = TSchemas['PlanModeDto'];
export type TPlanPeriod = TSchemas['PlanPeriodDto'];
export type TPublicPlans = TSchemas['PublicPlansDto'];
export type TPublicPlan = TSchemas['PublicPlanDto'];
export type TQuote = TSchemas['QuoteDto'];
export type TQuoteInput = TSchemas['CreateQuoteDto'];
export type TQuoteValidation = TSchemas['QuoteValidationDto'];
export type TPlanDraft = TSchemas['PlanDraftDto'];
export type TPaymentMethodOption = TSchemas['PaymentMethodOptionDto'];
export type TCheckout = TSchemas['CheckoutDto'];
export type TCreateCheckout = TSchemas['CreateCheckoutDto'];
export type TOrder = TSchemas['OrderDto'];
export type TOrderLine = TSchemas['OrderLineDto'];
export type TPaymentAttempt = TSchemas['PaymentAttemptDto'];
export type TDevPayment = TSchemas['DevPaymentDto'];
export type TPaymentMethodConfig = TSchemas['PaymentMethodConfigDto'];
export type TUpdatePaymentMethod = TSchemas['UpdatePaymentMethodDto'];
export type TFeatureSwitch = TSchemas['FeatureSwitchDto'];
export type TUpdateFeatureSwitch = TSchemas['UpdateFeatureSwitchDto'];
export type TPublicFeatures = TSchemas['PublicFeaturesDto'];
export type TAdminOrderSummary = TSchemas['AdminOrderSummaryDto'];
export type TAdminOrderDetail = TSchemas['AdminOrderDetailDto'];
export type TAdminOrderPage = TSchemas['AdminOrderPageDto'];
export type TCalendar = TSchemas['CalendarDto'];
export type TCalendarDay = TSchemas['CalendarDayDto'];
export type TSelection = TSchemas['SelectionDto'];
export type TSubscriptionSummary = TSchemas['SubscriptionSummaryDto'];
export type TOverview = TSchemas['OverviewDto'];
export type TDayOptions = TSchemas['DayOptionsDto'];
export type TDaySlotOptions = TSchemas['DaySlotOptionsDto'];
export type TChangeRequest = TSchemas['ChangeRequestDto'];
export type TAdminChangeRequest = TSchemas['AdminChangeRequestDto'];
export type TAdminSubscriptionSummary = TSchemas['AdminSubscriptionSummaryDto'];
export type TAdminSubscriptionDetail = TSchemas['AdminSubscriptionDetailDto'];
export type TAdminSubscriptionPage = TSchemas['AdminSubscriptionPageDto'];
export type TCutoffPolicy = TSchemas['CutoffPolicyDto'];
export type TKitchenSchedule = TSchemas['KitchenScheduleDto'];
export type TDeliveryInfo = TSchemas['DeliveryInfoDto'];
export type TStockItem = TSchemas['StockItemDto'];
export type TStockLot = TSchemas['StockLotDto'];
export type TStockMovement = TSchemas['StockMovementDto'];
export type TStorageLocation = TSchemas['StorageLocationDto'];
export type TProductionPreview = TSchemas['ProductionPreviewDto'];
export type TProductionLine = TSchemas['ProductionLineDto'];
export type TProductionNeed = TSchemas['NeedDto'];
export type TBlockedSelection = TSchemas['BlockedSelectionDto'];
export type TProductionPlan = TSchemas['ProductionPlanDto'];
export type TBatch = TSchemas['BatchDto'];
export type TQualityCheck = TSchemas['QualityCheckDto'];
export type TManifest = TSchemas['ManifestDto'];
export type TPackedUnit = TSchemas['PackedUnitDto'];
export type TLabel = TSchemas['LabelDto'];
export type TProcurementPlan = TSchemas['ProcurementPlanDto'];
export type TProcurementItem = TSchemas['ProcurementItemDto'];
export type TPurchaseOrder = TSchemas['PurchaseOrderDto'];
export type TPurchaseOrderLine = TSchemas['PurchaseOrderLineDto'];
export type TReceiveGoods = TSchemas['ReceiveGoodsDto'];
export type TLotTrace = TSchemas['LotTraceDto'];
export type TUnitTrace = TSchemas['UnitTraceDto'];
export type TLotSearchResult = TSchemas['LotSearchResultDto'];
export type TShipment = TSchemas['ShipmentDto'];
export type TRoute = TSchemas['RouteDto'];
export type TStop = TSchemas['StopDto'];
export type TStopShipment = TSchemas['StopShipmentDto'];
export type TVehicle = TSchemas['VehicleDto'];
export type TDriver = TSchemas['DriverDto'];
export type TDriverToday = TSchemas['DriverTodayDto'];
export type TCashShift = TSchemas['CashShiftDto'];
export type TDeliveryException = TSchemas['DeliveryExceptionDto'];
export type TOperationsReport = TSchemas['OperationsReportDto'];
export type TOperationsDay = TSchemas['OperationsDayDto'];
export type TCustomerDelivery = TSchemas['CustomerDeliveryDto'];
export type TRefund = TSchemas['RefundDto'];
export type TCustomerCredit = TSchemas['CustomerCreditDto'];
export type TReconciliation = TSchemas['ReconciliationDto'];
export type TReconciliationIssue = TSchemas['ReconciliationIssueDto'];
export type TFiscalOverview = TSchemas['FiscalOverviewDto'];
export type TFiscalDocument = TSchemas['FiscalDocumentDto'];
export type TAnalyticsSummary = TSchemas['AnalyticsSummaryDto'];
export type TMetricGroup = TSchemas['MetricGroupDto'];
export type TMetric = TSchemas['MetricDto'];
export type TDailyPoint = TSchemas['DailyPointDto'];
export type TAlert = TSchemas['AlertDto'];
export type TCmsPage = TSchemas['CmsPageDto'];
export type TPublicPage = TSchemas['PublicPageDto'];
export type TFaqEntry = TSchemas['FaqEntryDto'];
export type TTestimonial = TSchemas['TestimonialDto'];
export type TPublicTestimonial = TSchemas['PublicTestimonialDto'];
export type TContactChannels = TSchemas['ContactChannelsDto'];
export type TFoundAddress = TSchemas['FoundAddressDto'];
export type TDeliveryZone = TSchemas['PublicDeliveryZoneDto'];
export type TNotificationPreferences = TSchemas['NotificationPreferencesDto'];
export type TPrivacyRequest = TSchemas['PrivacyRequestDto'];
export type TAdminPrivacyRequest = TSchemas['AdminPrivacyRequestDto'];
export type TMfaStatus = TSchemas['MfaStatusDto'];
export type TMfaSetup = TSchemas['MfaSetupDto'];
export type TReadiness = TSchemas['ReadinessDto'];
export type TReadinessItem = TSchemas['ReadinessItemDto'];
export type TGeographyOverview = TSchemas['GeographyOverviewDto'];
export type TAdminCity = TSchemas['AdminCityDto'];
export type TAdminServiceArea = TSchemas['AdminServiceAreaDto'];
export type TAdminZone = TSchemas['AdminZoneDto'];
export type TAdminKitchen = TSchemas['AdminKitchenDto'];
export type TCityLaunch = TSchemas['CityLaunchDto'];
export type TLaunchCheck = TSchemas['LaunchCheckDto'];
export type TKitchenLoad = TSchemas['KitchenLoadDto'];
export type TKitchenLoadDay = TSchemas['KitchenLoadDayDto'];
export type TReoptimizeResult = TSchemas['ReoptimizeResultDto'];

export type TClientKind = 'web' | 'admin' | 'mobile';

export type TApiClientOptions = {
  /** Base URL including the version prefix, e.g. `https://api.fitpack.rs/v1`. */
  baseUrl: string;
  /** Identifies the first-party client (ADR 003). Omit for anonymous server-side calls. */
  client?: TClientKind;
  /** Browser apps use httpOnly cookies (`include`); native apps send bearer tokens. */
  credentials?: RequestCredentials;
  /** Native only: returns the short-lived access token from secure storage. */
  getAccessToken?: () => Promise<string | null> | string | null;
  /**
   * Called once when a request gets 401; concurrent 401s share one call. Return true if a new
   * session was obtained, and the request is retried once.
   */
  refresh?: () => Promise<boolean>;
  /** Called when refreshing fails: the session is over. */
  onSessionExpired?: () => void;
  /** openapi-fetch always passes a `Request`. */
  fetch?: (input: Request) => Promise<Response>;
};

/** Auth endpoints never trigger a refresh-and-retry. */
const NO_RETRY =
  /\/v1\/auth\/(login|refresh|register|verify-email|resend-verification|forgot-password|reset-password|accept-invite|logout)$/;

/** OpenAPI paths already contain `/v1`; accept either form of base URL. */
export const stripVersionPrefix = (baseUrl: string): string =>
  baseUrl.replace(/\/+$/, '').replace(/\/v\d+$/, '');

export const createApiClient = ({
  baseUrl,
  client,
  credentials,
  getAccessToken,
  refresh,
  onSessionExpired,
  fetch: customFetch,
}: TApiClientOptions) => {
  const baseFetch = customFetch ?? ((input: Request) => globalThis.fetch(input));
  let inflight: Promise<boolean> | null = null;
  const refreshOnce = () => {
    inflight ??= (refresh ? refresh() : Promise.resolve(false))
      .catch(() => false)
      .finally(() => {
        inflight = null;
      });
    return inflight;
  };

  const withAuth = async (request: Request): Promise<Request> => {
    if (!getAccessToken) return request;
    const token = await getAccessToken();
    if (!token) return request;
    const headers = new Headers(request.headers);
    headers.set('Authorization', `Bearer ${token}`);
    return new Request(request, { headers });
  };

  const authFetch = async (input: Request): Promise<Response> => {
    const retry = input.clone();
    const response = await baseFetch(await withAuth(input));
    if (response.status !== 401 || !refresh || NO_RETRY.test(new URL(input.url).pathname)) {
      return response;
    }
    if (!(await refreshOnce())) {
      onSessionExpired?.();
      return response;
    }
    return baseFetch(await withAuth(retry));
  };

  const api = createClient<paths>({
    baseUrl: stripVersionPrefix(baseUrl),
    fetch: authFetch,
    ...(credentials ? { credentials } : {}),
  });

  if (client) {
    const identify: Middleware = {
      onRequest({ request }) {
        request.headers.set('x-fp-client', client);
        return request;
      },
    };
    api.use(identify);
  }
  return api;
};

export type TApiClient = ReturnType<typeof createApiClient>;

/** Cookie-based refresh for the web and admin apps. */
export const createCookieRefresher =
  (baseUrl: string, client: 'web' | 'admin', fetchImpl: typeof fetch = globalThis.fetch) =>
  async (): Promise<boolean> => {
    const response = await fetchImpl(`${stripVersionPrefix(baseUrl)}/v1/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'content-type': 'application/json', 'x-fp-client': client },
      body: '{}',
    });
    return response.ok;
  };

type TResult<T> = { data?: T; error?: unknown; response: Response };

/** Returns the data or throws `ApiError` (stable code + Serbian message). */
export const unwrap = async <T>(promise: Promise<TResult<T>>): Promise<T> => {
  const { data, error, response } = await promise;
  if (!response.ok || error !== undefined) throw new ApiError(response.status, error);
  return data as T;
};
