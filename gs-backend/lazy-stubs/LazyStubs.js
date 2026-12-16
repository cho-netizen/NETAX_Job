// 자동 생성 — 직접 고치지 말 것. 생성: tools/build-lazy.js (켠 묶음: tools/lazy-mods.json)
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음의 지문·받아올 파일·대리. 장치 설명은 gs-backend/Lazy.js
// 이 파일은 job 서버에만 올라간다(하위 폴더라 직결 서버·시험 도구는 읽지 않고 원본 파일을 그대로 쓴다).
var LAZY_BASE_ = "https://job.netax.kr/app/lazy/";
var LAZY_MODS_ = {
  nextools: {"k":"text","h":"11d2cc92502e74a7a856c8244663244d7c8a9a90753db88a5486f2eb1f2aa38b","f":"nextools.11d2cc92502e74a7.txt","c":460105},
  engine: {"k":"text","h":"2afe4cada19e58f823555deb409b271b69751b9a79627d2c05bd23b7522d3e55","f":"engine.2afe4cada19e58f8.txt","c":1198047},
  night: {"k":"js","h":"a8bda622314f5eee46634b798bacd4250ddde401b2a1f59f1e249e5acd34f447","f":"night.a8bda622314f5eee.txt","c":479227}
};
var LAZY_NAMES_ = {
  night: ["commSeamList_","envCalendar_","envDatedSections_","envDbJson_","envDiffArticles_","envDue_","envEnsureTrigger_","envFetch_","envFlagged_","envFolder_","envHash_","envImpactedFns_","envKeyLastOk_","envKeyNightly_","envKeySet_","envKeyStatus_","envLawArticleHashes_","envLawDbDir_","envLawVersions_","envParseDate_","envReadJson_","envRecent_","envScrubKeys_","envStripHtml_","envTechCheck_","envToday_","envWatchCapabilities_","envWatchForReport_","envWatchForms_","envWatchLast_","envWatchLaws_","envWatchList_","envWatchPrecedents_","envWatchRefs_","envWriteJson_","knhAddDays_","knhAuditGuides_","knhAuditTemplates_","knhBase_","knhCaseMaterial_","knhCaseRows_","knhChangeRatio_","knhCitationKeys_","knhClsCheck_","knhClsNightly_","knhClsPointers_","knhClsWords_","knhCountUse_","knhCoverage_","knhCurrencyCtx_","knhCurrency_","knhDaysBetween_","knhDecide_","knhDecisions_","knhDir_","knhDispatch_","knhDocCurrencyNow_","knhDocFacts_","knhFindFile_","knhFolder_","knhForReport_","knhIdxAddCurrency_","knhIdxBrief_","knhIdxCompare_","knhIdxEntry_","knhIdxForScreen_","knhIdxGather_","knhIdxGist_","knhIdxIsItem_","knhIdxListing_","knhIdxMeta_","knhIdxMod_","knhIdxNightly_","knhIdxReadFile_","knhIdxRoots_","knhIdxSubs_","knhIdxSync_","knhIdxTitle_","knhIdxTouch_","knhItemCites_","knhItemDates_","knhItemFacts_","knhItemScore_","knhItemTerms_","knhItemVolatile_","knhJudgeDecide_","knhJudgeDecisions_","knhJudge_","knhLawChanges_","knhLawConfirmKey_","knhLawConfirmMap_","knhLawConfirm_","knhLawLabel_","knhLawReview_","knhLedger_","knhListFiles_","knhMask_","knhMd5_","knhNightly_","knhNow_","knhPaidGaps_","knhParseIndex_","knhPickIntake_","knhProposalDetail_","knhProposals_","knhRaiseDecisions_","knhReadJson_","knhStatusOf_","knhStripHeader_","knhSub_","knhSyncFromGithub_","knhTaxItemRead_","knhTaxItemsAll_","knhTaxItemsSearch_","knhTotals_","knhTplApplyStamp_","knhTplParseStamp_","knhTplStampDesc_","knhTplStampLine_","knhTplStampText_","knhTplVer_","knhUses_","knhWriteJson_","knhYmd_","lawVisionRun_","runEnvWatchNightlyBody_","runEnvWatch_","runSysAuditAiNightlyBody_","runSysAuditAiRetryBody_","si_book_","si_briefLine_","si_cands_","si_days_","si_get_","si_markShipped_","si_nextId_","si_norm_","si_read_","si_seedRows_","si_set_","si_summarize_","si_summary_","si_sync_","si_today_","si_urgentTg_","si_writeTop_","si_write_","sv_beats_","sv_briefLine_","sv_cands_","sv_card_","sv_decide_","sv_decisions_","sv_file_","sv_get_","sv_itemText_","sv_now_","sv_readJson_","sv_tgButton_","sv_tick_","sv_words_","sv_writeJson_","sv_ymd_","sysAuditAiChunks_","sysAuditAiNightly_","sysAuditAiPrompt_","sysAuditAiRunNow_","sysAuditAiTransient_","sysAuditCitations_","sysAuditCollectFiles_","sysAuditEnsureTrigger_","sysAuditFeatureDiffText_","sysAuditFeatureDiff_","sysAuditFeatureList_","sysAuditFeatureRecord_","sysAuditFlaggedAuditData_","sysAuditFlaggedForPaid_","sysAuditGuard_","sysAuditHash_","sysAuditLaw_","sysAuditMaskClient_","sysAuditNightly_","sysAuditNow_","sysAuditParseAi_","sysAuditPathCheck_","sysAuditPathData_","sysAuditPathResolver_","sysAuditPrefixRoutes_","sysAuditReadJson_","sysAuditReportFolder_","sysAuditReportMd_","sysAuditResult_","sysAuditRules_","sysAuditRunAi_","sysAuditRunNow_","sysAuditSave_","sysAuditScreenActions_","sysAuditServerActions_","sysAuditStale_","sysAuditSummary_","sysAuditToolNames_","sysAuditWalk_"]
};
var LAZY_ENGINE_NAMES_ = ["BUILDING_ADJUSTMENT_TABLE","BUILDING_STRUCTURE_TABLE","BUILDING_USE_TABLE","CALC_TAX_FUNC_NAMES","NX_RATE_TABLES_","__NX_REF_HISTORY_ON","allocateInheritanceTaxByHeirJS","calculateAcquisitionAllocationJS","calculateAcquisitionTaxJS","calculateAdjustedShareCountJS","calculateBuildingStandardPriceByDateJS","calculateBuildingStandardPriceJS","calculateBuildingStandardPriceMultiJS","calculateBurdenedGiftTransferJS","calculateBusinessOpportunityGiftTaxJS","calculateBusinessSuccessionDeferralAmountJS","calculateBusinessSuccessionDeferralClawbackJS","calculateBusinessTransferCarryoverJS","calculateCapitalIncreaseGiftTaxJS","calculateCapitalReductionGiftTaxJS","calculateCharityDonationTaxExclusionJS","calculateClawbackInterestJS","calculateCoInheritedRightPriorityJS","calculateCohabitationMergerExclusionJS","calculateControllingShareholderStockJS","calculateConvertibleBondGiftTaxJS","calculateCulturalHeritageHouseExclusionJS","calculateCulturalHeritageTaxDeferralJS","calculateDebtForgivenessGiftTaxJS","calculateDeemedInheritancePropertyJS","calculateDerivativeTransferTaxJS","calculateDisabledPersonTrustExclusionJS","calculateDividendDifferenceJS","calculateDonorDirectTransferDeemedJS","calculateEmigratedFarmHouseExclusionJS","calculateExcessDividendGiftTaxJS","calculateExitTaxJS","calculateFarmlandGiftTaxReductionJS","calculateFarmlandRepurchaseRefundJS","calculateFilingPenaltyReductionJS","calculateForcedShareReturnJS","calculateFreePropertyUseGiftTaxJS","calculateGiftReturnJS","calculateGiftSpecialProvisionOverlapJS","calculateGiftTaxJS","calculateGoodwillValueJS","calculateGroundRightValueJS","calculateHoldingCompanyContributionDeferralJS","calculateHoldingResidencyExceptionJS","calculateHouseValueJS","calculateInKindContributionGiftTaxJS","calculateIndustrialComplexRelocationLotRateJS","calculateInheritanceRedivisionGiftJS","calculateInheritanceSpecialCorrectionJS","calculateInheritanceTaxJS","calculateInheritedHouseExclusionJS","calculateInheritedHouseUndividedRegistrationClawbackJS","calculateInheritedPresaleRightExclusionJS","calculateInheritedUnionRightExclusionJS","calculateInstallmentPaymentScheduleJS","calculateInstallmentSplitPaymentLimitJS","calculateInsuranceProceedsGiftTaxJS","calculateInterestFreeLoanGiftAmountJS","calculateLandValueJS","calculateListedStockValueJS","calculateLongTermMortgageHouseExclusionJS","calculateLongTermRentalHouseReductionJS","calculateLowPriceTransferGiftAmountJS","calculateMarriageMergerExclusionJS","calculateMemberRightValueJS","calculateMergerBenefitGiftTaxJS","calculateMiningRightValueJS","calculateMortgagedOrLeasedPropertyValueJS","calculateMuseumRelocationInstallmentJS","calculateMutualGrowthLeaseExclusionJS","calculateNationalForestLandReductionJS","calculateNewHouseAcquisitionReductionJS","calculateNomineeTrustGiftTaxJS","calculateNonBusinessLandJS","calculateNontaxableGiftPropertyJS","calculateNontaxableInheritancePropertyJS","calculateOpportunitySegmentProfitJS","calculateOrgChangeGiftTaxJS","calculateOtherTangiblePropertyValueJS","calculateOverseasAssetTransferTaxJS","calculateOverseasAssetTransferTaxMultiJS","calculatePatentRightValueJS","calculatePeriodicPaymentRightValueJS","calculatePopulationDeclineAreaHouseExclusionJS","calculatePre1990AcquisitionStandardPriceJS","calculatePreIpoStockValueJS","calculatePreNoticeStandardPriceJS","calculatePresaleRightOneHouseExclusionJS","calculateProjectReitContributionDeferralJS","calculatePropertyAcquisitionFundsGiftTaxJS","calculatePropertyInKindPaymentEligibilityJS","calculatePropertyInKindStockReceiptValueJS","calculatePropertyTaxJS","calculatePropertyUseServiceGiftTaxJS","calculatePropertyValueIncreaseGiftTaxJS","calculateProportionalAllocationJS","calculatePublicInterestOrgPenaltyJS","calculatePublicRentalHousingLandReductionJS","calculateReconstructionRightsOneHouseExclusionJS","calculateRegistrationLicenseTaxJS","calculateRelatedPartyTransactionGiftTaxJS","calculateRentalConversionValueJS","calculateRentalHousingResidenceClawbackJS","calculateRentalHousingResidenceExclusionJS","calculateReplacementHouseExclusionJS","calculateRestructuringPropertyReductionJS","calculateReturnFarmHouseClawbackJS","calculateReturnFarmHouseExclusionJS","calculateRuralHouseOneHouseExclusionJS","calculateShareSwapGainRecognitionJS","calculateSpecialRateGiftTaxClawbackJS","calculateSpecialRateGiftTaxJS","calculateSpecificCorporationGiftTaxJS","calculateSpousePropertyTransferGiftTaxJS","calculateStockListingGiftTaxJS","calculateStockTransferTaxJS","calculateStockTransferTaxWithCarryoverJS","calculateSuccessionDeductionClawbackJS","calculateTaxExclusionPeriodJS","calculateTemporaryTwoHouseExclusionJS","calculateTransferRelatedPartyPriceAdjustmentJS","calculateTransferTaxMultiJS","calculateTransferTaxSingleJS","calculateTransferTaxWithCarryoverJS","calculateTrustBenefitValueJS","calculateTrustIncomeGiftTaxJS","calculateUnlistedStockValueJS","calculateUnsoldHouseAcquisitionReductionJS","calculateUnsoldHouseOneHouseExclusionJS","calculateVirtualAssetValueJS","checkCorrectionClaimEligibilityJS","checkFairMarketValueRecognitionJS","checkMajorShareholderJS","expandReplotmentIncreaseJS","explainConditionalRightValuationFactorsJS","judgeTaxReliefJS","judgeTaxReliefKindsJS","listBuildingPriceTablesByYearJS","lookupLandGradeValueJS","nxRefundRateAt_","nxShiftTaxDeadline_","prelimDeadlineJS","resolveCalcTaxFunctions","stockPrelimDeadlineJS","transferFilingKindJS"];
// ── ③ 밤 점검·이음매 점검표 대리 202개 ──
function commSeamList_() { return lazyCall_("night", "commSeamList_", this, arguments); }
function envCalendar_() { return lazyCall_("night", "envCalendar_", this, arguments); }
function envDatedSections_() { return lazyCall_("night", "envDatedSections_", this, arguments); }
function envDbJson_() { return lazyCall_("night", "envDbJson_", this, arguments); }
function envDiffArticles_() { return lazyCall_("night", "envDiffArticles_", this, arguments); }
function envDue_() { return lazyCall_("night", "envDue_", this, arguments); }
function envEnsureTrigger_() { return lazyCall_("night", "envEnsureTrigger_", this, arguments); }
function envFetch_() { return lazyCall_("night", "envFetch_", this, arguments); }
function envFlagged_() { return lazyCall_("night", "envFlagged_", this, arguments); }
function envFolder_() { return lazyCall_("night", "envFolder_", this, arguments); }
function envHash_() { return lazyCall_("night", "envHash_", this, arguments); }
function envImpactedFns_() { return lazyCall_("night", "envImpactedFns_", this, arguments); }
function envKeyLastOk_() { return lazyCall_("night", "envKeyLastOk_", this, arguments); }
function envKeyNightly_() { return lazyCall_("night", "envKeyNightly_", this, arguments); }
function envKeySet_() { return lazyCall_("night", "envKeySet_", this, arguments); }
function envKeyStatus_() { return lazyCall_("night", "envKeyStatus_", this, arguments); }
function envLawArticleHashes_() { return lazyCall_("night", "envLawArticleHashes_", this, arguments); }
function envLawDbDir_() { return lazyCall_("night", "envLawDbDir_", this, arguments); }
function envLawVersions_() { return lazyCall_("night", "envLawVersions_", this, arguments); }
function envParseDate_() { return lazyCall_("night", "envParseDate_", this, arguments); }
function envReadJson_() { return lazyCall_("night", "envReadJson_", this, arguments); }
function envRecent_() { return lazyCall_("night", "envRecent_", this, arguments); }
function envScrubKeys_() { return lazyCall_("night", "envScrubKeys_", this, arguments); }
function envStripHtml_() { return lazyCall_("night", "envStripHtml_", this, arguments); }
function envTechCheck_() { return lazyCall_("night", "envTechCheck_", this, arguments); }
function envToday_() { return lazyCall_("night", "envToday_", this, arguments); }
function envWatchCapabilities_() { return lazyCall_("night", "envWatchCapabilities_", this, arguments); }
function envWatchForReport_() { return lazyCall_("night", "envWatchForReport_", this, arguments); }
function envWatchForms_() { return lazyCall_("night", "envWatchForms_", this, arguments); }
function envWatchLast_() { return lazyCall_("night", "envWatchLast_", this, arguments); }
function envWatchLaws_() { return lazyCall_("night", "envWatchLaws_", this, arguments); }
function envWatchList_() { return lazyCall_("night", "envWatchList_", this, arguments); }
function envWatchPrecedents_() { return lazyCall_("night", "envWatchPrecedents_", this, arguments); }
function envWatchRefs_() { return lazyCall_("night", "envWatchRefs_", this, arguments); }
function envWriteJson_() { return lazyCall_("night", "envWriteJson_", this, arguments); }
function knhAddDays_() { return lazyCall_("night", "knhAddDays_", this, arguments); }
function knhAuditGuides_() { return lazyCall_("night", "knhAuditGuides_", this, arguments); }
function knhAuditTemplates_() { return lazyCall_("night", "knhAuditTemplates_", this, arguments); }
function knhBase_() { return lazyCall_("night", "knhBase_", this, arguments); }
function knhCaseMaterial_() { return lazyCall_("night", "knhCaseMaterial_", this, arguments); }
function knhCaseRows_() { return lazyCall_("night", "knhCaseRows_", this, arguments); }
function knhChangeRatio_() { return lazyCall_("night", "knhChangeRatio_", this, arguments); }
function knhCitationKeys_() { return lazyCall_("night", "knhCitationKeys_", this, arguments); }
function knhClsCheck_() { return lazyCall_("night", "knhClsCheck_", this, arguments); }
function knhClsNightly_() { return lazyCall_("night", "knhClsNightly_", this, arguments); }
function knhClsPointers_() { return lazyCall_("night", "knhClsPointers_", this, arguments); }
function knhClsWords_() { return lazyCall_("night", "knhClsWords_", this, arguments); }
function knhCountUse_() { return lazyCall_("night", "knhCountUse_", this, arguments); }
function knhCoverage_() { return lazyCall_("night", "knhCoverage_", this, arguments); }
function knhCurrencyCtx_() { return lazyCall_("night", "knhCurrencyCtx_", this, arguments); }
function knhCurrency_() { return lazyCall_("night", "knhCurrency_", this, arguments); }
function knhDaysBetween_() { return lazyCall_("night", "knhDaysBetween_", this, arguments); }
function knhDecide_() { return lazyCall_("night", "knhDecide_", this, arguments); }
function knhDecisions_() { return lazyCall_("night", "knhDecisions_", this, arguments); }
function knhDir_() { return lazyCall_("night", "knhDir_", this, arguments); }
function knhDispatch_() { return lazyCall_("night", "knhDispatch_", this, arguments); }
function knhDocCurrencyNow_() { return lazyCall_("night", "knhDocCurrencyNow_", this, arguments); }
function knhDocFacts_() { return lazyCall_("night", "knhDocFacts_", this, arguments); }
function knhFindFile_() { return lazyCall_("night", "knhFindFile_", this, arguments); }
function knhFolder_() { return lazyCall_("night", "knhFolder_", this, arguments); }
function knhForReport_() { return lazyCall_("night", "knhForReport_", this, arguments); }
function knhIdxAddCurrency_() { return lazyCall_("night", "knhIdxAddCurrency_", this, arguments); }
function knhIdxBrief_() { return lazyCall_("night", "knhIdxBrief_", this, arguments); }
function knhIdxCompare_() { return lazyCall_("night", "knhIdxCompare_", this, arguments); }
function knhIdxEntry_() { return lazyCall_("night", "knhIdxEntry_", this, arguments); }
function knhIdxForScreen_() { return lazyCall_("night", "knhIdxForScreen_", this, arguments); }
function knhIdxGather_() { return lazyCall_("night", "knhIdxGather_", this, arguments); }
function knhIdxGist_() { return lazyCall_("night", "knhIdxGist_", this, arguments); }
function knhIdxIsItem_() { return lazyCall_("night", "knhIdxIsItem_", this, arguments); }
function knhIdxListing_() { return lazyCall_("night", "knhIdxListing_", this, arguments); }
function knhIdxMeta_() { return lazyCall_("night", "knhIdxMeta_", this, arguments); }
function knhIdxMod_() { return lazyCall_("night", "knhIdxMod_", this, arguments); }
function knhIdxNightly_() { return lazyCall_("night", "knhIdxNightly_", this, arguments); }
function knhIdxReadFile_() { return lazyCall_("night", "knhIdxReadFile_", this, arguments); }
function knhIdxRoots_() { return lazyCall_("night", "knhIdxRoots_", this, arguments); }
function knhIdxSubs_() { return lazyCall_("night", "knhIdxSubs_", this, arguments); }
function knhIdxSync_() { return lazyCall_("night", "knhIdxSync_", this, arguments); }
function knhIdxTitle_() { return lazyCall_("night", "knhIdxTitle_", this, arguments); }
function knhIdxTouch_() { return lazyCall_("night", "knhIdxTouch_", this, arguments); }
function knhItemCites_() { return lazyCall_("night", "knhItemCites_", this, arguments); }
function knhItemDates_() { return lazyCall_("night", "knhItemDates_", this, arguments); }
function knhItemFacts_() { return lazyCall_("night", "knhItemFacts_", this, arguments); }
function knhItemScore_() { return lazyCall_("night", "knhItemScore_", this, arguments); }
function knhItemTerms_() { return lazyCall_("night", "knhItemTerms_", this, arguments); }
function knhItemVolatile_() { return lazyCall_("night", "knhItemVolatile_", this, arguments); }
function knhJudgeDecide_() { return lazyCall_("night", "knhJudgeDecide_", this, arguments); }
function knhJudgeDecisions_() { return lazyCall_("night", "knhJudgeDecisions_", this, arguments); }
function knhJudge_() { return lazyCall_("night", "knhJudge_", this, arguments); }
function knhLawChanges_() { return lazyCall_("night", "knhLawChanges_", this, arguments); }
function knhLawConfirmKey_() { return lazyCall_("night", "knhLawConfirmKey_", this, arguments); }
function knhLawConfirmMap_() { return lazyCall_("night", "knhLawConfirmMap_", this, arguments); }
function knhLawConfirm_() { return lazyCall_("night", "knhLawConfirm_", this, arguments); }
function knhLawLabel_() { return lazyCall_("night", "knhLawLabel_", this, arguments); }
function knhLawReview_() { return lazyCall_("night", "knhLawReview_", this, arguments); }
function knhLedger_() { return lazyCall_("night", "knhLedger_", this, arguments); }
function knhListFiles_() { return lazyCall_("night", "knhListFiles_", this, arguments); }
function knhMask_() { return lazyCall_("night", "knhMask_", this, arguments); }
function knhMd5_() { return lazyCall_("night", "knhMd5_", this, arguments); }
function knhNightly_() { return lazyCall_("night", "knhNightly_", this, arguments); }
function knhNow_() { return lazyCall_("night", "knhNow_", this, arguments); }
function knhPaidGaps_() { return lazyCall_("night", "knhPaidGaps_", this, arguments); }
function knhParseIndex_() { return lazyCall_("night", "knhParseIndex_", this, arguments); }
function knhPickIntake_() { return lazyCall_("night", "knhPickIntake_", this, arguments); }
function knhProposalDetail_() { return lazyCall_("night", "knhProposalDetail_", this, arguments); }
function knhProposals_() { return lazyCall_("night", "knhProposals_", this, arguments); }
function knhRaiseDecisions_() { return lazyCall_("night", "knhRaiseDecisions_", this, arguments); }
function knhReadJson_() { return lazyCall_("night", "knhReadJson_", this, arguments); }
function knhStatusOf_() { return lazyCall_("night", "knhStatusOf_", this, arguments); }
function knhStripHeader_() { return lazyCall_("night", "knhStripHeader_", this, arguments); }
function knhSub_() { return lazyCall_("night", "knhSub_", this, arguments); }
function knhSyncFromGithub_() { return lazyCall_("night", "knhSyncFromGithub_", this, arguments); }
function knhTaxItemRead_() { return lazyCall_("night", "knhTaxItemRead_", this, arguments); }
function knhTaxItemsAll_() { return lazyCall_("night", "knhTaxItemsAll_", this, arguments); }
function knhTaxItemsSearch_() { return lazyCall_("night", "knhTaxItemsSearch_", this, arguments); }
function knhTotals_() { return lazyCall_("night", "knhTotals_", this, arguments); }
function knhTplApplyStamp_() { return lazyCall_("night", "knhTplApplyStamp_", this, arguments); }
function knhTplParseStamp_() { return lazyCall_("night", "knhTplParseStamp_", this, arguments); }
function knhTplStampDesc_() { return lazyCall_("night", "knhTplStampDesc_", this, arguments); }
function knhTplStampLine_() { return lazyCall_("night", "knhTplStampLine_", this, arguments); }
function knhTplStampText_() { return lazyCall_("night", "knhTplStampText_", this, arguments); }
function knhTplVer_() { return lazyCall_("night", "knhTplVer_", this, arguments); }
function knhUses_() { return lazyCall_("night", "knhUses_", this, arguments); }
function knhWriteJson_() { return lazyCall_("night", "knhWriteJson_", this, arguments); }
function knhYmd_() { return lazyCall_("night", "knhYmd_", this, arguments); }
function lawVisionRun_() { return lazyCall_("night", "lawVisionRun_", this, arguments); }
function runEnvWatchNightlyBody_() { return lazyCall_("night", "runEnvWatchNightlyBody_", this, arguments); }
function runEnvWatch_() { return lazyCall_("night", "runEnvWatch_", this, arguments); }
function runSysAuditAiNightlyBody_() { return lazyCall_("night", "runSysAuditAiNightlyBody_", this, arguments); }
function runSysAuditAiRetryBody_() { return lazyCall_("night", "runSysAuditAiRetryBody_", this, arguments); }
function si_book_() { return lazyCall_("night", "si_book_", this, arguments); }
function si_briefLine_() { return lazyCall_("night", "si_briefLine_", this, arguments); }
function si_cands_() { return lazyCall_("night", "si_cands_", this, arguments); }
function si_days_() { return lazyCall_("night", "si_days_", this, arguments); }
function si_get_() { return lazyCall_("night", "si_get_", this, arguments); }
function si_markShipped_() { return lazyCall_("night", "si_markShipped_", this, arguments); }
function si_nextId_() { return lazyCall_("night", "si_nextId_", this, arguments); }
function si_norm_() { return lazyCall_("night", "si_norm_", this, arguments); }
function si_read_() { return lazyCall_("night", "si_read_", this, arguments); }
function si_seedRows_() { return lazyCall_("night", "si_seedRows_", this, arguments); }
function si_set_() { return lazyCall_("night", "si_set_", this, arguments); }
function si_summarize_() { return lazyCall_("night", "si_summarize_", this, arguments); }
function si_summary_() { return lazyCall_("night", "si_summary_", this, arguments); }
function si_sync_() { return lazyCall_("night", "si_sync_", this, arguments); }
function si_today_() { return lazyCall_("night", "si_today_", this, arguments); }
function si_urgentTg_() { return lazyCall_("night", "si_urgentTg_", this, arguments); }
function si_writeTop_() { return lazyCall_("night", "si_writeTop_", this, arguments); }
function si_write_() { return lazyCall_("night", "si_write_", this, arguments); }
function sv_beats_() { return lazyCall_("night", "sv_beats_", this, arguments); }
function sv_briefLine_() { return lazyCall_("night", "sv_briefLine_", this, arguments); }
function sv_cands_() { return lazyCall_("night", "sv_cands_", this, arguments); }
function sv_card_() { return lazyCall_("night", "sv_card_", this, arguments); }
function sv_decide_() { return lazyCall_("night", "sv_decide_", this, arguments); }
function sv_decisions_() { return lazyCall_("night", "sv_decisions_", this, arguments); }
function sv_file_() { return lazyCall_("night", "sv_file_", this, arguments); }
function sv_get_() { return lazyCall_("night", "sv_get_", this, arguments); }
function sv_itemText_() { return lazyCall_("night", "sv_itemText_", this, arguments); }
function sv_now_() { return lazyCall_("night", "sv_now_", this, arguments); }
function sv_readJson_() { return lazyCall_("night", "sv_readJson_", this, arguments); }
function sv_tgButton_() { return lazyCall_("night", "sv_tgButton_", this, arguments); }
function sv_tick_() { return lazyCall_("night", "sv_tick_", this, arguments); }
function sv_words_() { return lazyCall_("night", "sv_words_", this, arguments); }
function sv_writeJson_() { return lazyCall_("night", "sv_writeJson_", this, arguments); }
function sv_ymd_() { return lazyCall_("night", "sv_ymd_", this, arguments); }
function sysAuditAiChunks_() { return lazyCall_("night", "sysAuditAiChunks_", this, arguments); }
function sysAuditAiNightly_() { return lazyCall_("night", "sysAuditAiNightly_", this, arguments); }
function sysAuditAiPrompt_() { return lazyCall_("night", "sysAuditAiPrompt_", this, arguments); }
function sysAuditAiRunNow_() { return lazyCall_("night", "sysAuditAiRunNow_", this, arguments); }
function sysAuditAiTransient_() { return lazyCall_("night", "sysAuditAiTransient_", this, arguments); }
function sysAuditCitations_() { return lazyCall_("night", "sysAuditCitations_", this, arguments); }
function sysAuditCollectFiles_() { return lazyCall_("night", "sysAuditCollectFiles_", this, arguments); }
function sysAuditEnsureTrigger_() { return lazyCall_("night", "sysAuditEnsureTrigger_", this, arguments); }
function sysAuditFeatureDiffText_() { return lazyCall_("night", "sysAuditFeatureDiffText_", this, arguments); }
function sysAuditFeatureDiff_() { return lazyCall_("night", "sysAuditFeatureDiff_", this, arguments); }
function sysAuditFeatureList_() { return lazyCall_("night", "sysAuditFeatureList_", this, arguments); }
function sysAuditFeatureRecord_() { return lazyCall_("night", "sysAuditFeatureRecord_", this, arguments); }
function sysAuditFlaggedAuditData_() { return lazyCall_("night", "sysAuditFlaggedAuditData_", this, arguments); }
function sysAuditFlaggedForPaid_() { return lazyCall_("night", "sysAuditFlaggedForPaid_", this, arguments); }
function sysAuditGuard_() { return lazyCall_("night", "sysAuditGuard_", this, arguments); }
function sysAuditHash_() { return lazyCall_("night", "sysAuditHash_", this, arguments); }
function sysAuditLaw_() { return lazyCall_("night", "sysAuditLaw_", this, arguments); }
function sysAuditMaskClient_() { return lazyCall_("night", "sysAuditMaskClient_", this, arguments); }
function sysAuditNightly_() { return lazyCall_("night", "sysAuditNightly_", this, arguments); }
function sysAuditNow_() { return lazyCall_("night", "sysAuditNow_", this, arguments); }
function sysAuditParseAi_() { return lazyCall_("night", "sysAuditParseAi_", this, arguments); }
function sysAuditPathCheck_() { return lazyCall_("night", "sysAuditPathCheck_", this, arguments); }
function sysAuditPathData_() { return lazyCall_("night", "sysAuditPathData_", this, arguments); }
function sysAuditPathResolver_() { return lazyCall_("night", "sysAuditPathResolver_", this, arguments); }
function sysAuditPrefixRoutes_() { return lazyCall_("night", "sysAuditPrefixRoutes_", this, arguments); }
function sysAuditReadJson_() { return lazyCall_("night", "sysAuditReadJson_", this, arguments); }
function sysAuditReportFolder_() { return lazyCall_("night", "sysAuditReportFolder_", this, arguments); }
function sysAuditReportMd_() { return lazyCall_("night", "sysAuditReportMd_", this, arguments); }
function sysAuditResult_() { return lazyCall_("night", "sysAuditResult_", this, arguments); }
function sysAuditRules_() { return lazyCall_("night", "sysAuditRules_", this, arguments); }
function sysAuditRunAi_() { return lazyCall_("night", "sysAuditRunAi_", this, arguments); }
function sysAuditRunNow_() { return lazyCall_("night", "sysAuditRunNow_", this, arguments); }
function sysAuditSave_() { return lazyCall_("night", "sysAuditSave_", this, arguments); }
function sysAuditScreenActions_() { return lazyCall_("night", "sysAuditScreenActions_", this, arguments); }
function sysAuditServerActions_() { return lazyCall_("night", "sysAuditServerActions_", this, arguments); }
function sysAuditStale_() { return lazyCall_("night", "sysAuditStale_", this, arguments); }
function sysAuditSummary_() { return lazyCall_("night", "sysAuditSummary_", this, arguments); }
function sysAuditToolNames_() { return lazyCall_("night", "sysAuditToolNames_", this, arguments); }
function sysAuditWalk_() { return lazyCall_("night", "sysAuditWalk_", this, arguments); }
// ── 묶음 밖에서도 쓰는 값(묶음에서 빼고 여기 하나만) ──
// =============================================================================================
// [2026.10.20 추가] 세무사님 "아니 이런 말도 안되는 일이 있나? 내가 모르는 사이에 소리없이 시스템이 망가졌구나"
//   work → job으로 옮길 때 업무관리자 지침 도구 4종이 job AI탭에서 빠졌는데, job 지시문에는 "그 도구를 쓰라"는 문장이 남아 있었고 아무 경고도 없었다.
//   ① 지시문↔도구 일치(규칙 점검, 0원): 경로(job AI·work AI·AI 지휘)마다 실제로 켜진 도구 목록을 코드에서 그대로 받아,
//      그 경로의 지시문·켜진 도구의 설명·업무관리자 지침(job)에 나오는 도구 이름이 그 목록에 있는지 본다. 마스터 프로필은 지시문에 들어 있어 함께 본다.
//   ② 기능이 빠지는 것 감시: 배포 직후 점검(deploySmoke_)마다 경로별 도구 + 화면이 부르는 서버 동작(callGas) + 서버가 받는 동작을 기록하고,
//      직전 배포보다 줄어든 것을 "⚠ 이번 반영으로 빠진 기능"으로 띄운다(의도된 제거라도 세무사님이 볼 수 있게).
// =============================================================================================
var SYS_AUDIT_PROBE_ = { probe: 'sys-audit' }; // callClaude가 이 객체와 같을 때만 도구 목록을 돌려준다(Code.js) — JSON 요청으로는 만들 수 없음
// 대리의 글(String(함수))은 진짜 함수 글로 — 이음매 점검이 함수 글 속 낱말을 본다
(function () { var g = typeof globalThis !== "undefined" ? globalThis : this; Object.keys(LAZY_NAMES_).forEach(function (m) { LAZY_NAMES_[m].forEach(function (n) { var f = g[n]; if (typeof f === "function") f.toString = function () { return lazyFn_(m, n).toString(); }; }); }); })();
