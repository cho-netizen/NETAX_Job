// 자동 생성 — 직접 고치지 말 것. 생성: tools/build-lazy.js (켠 묶음: tools/lazy-mods.json)
// [2026-12-17 job 서버 나누기] 쓸 때 받아오는 코드 묶음의 지문·받아올 파일·대리. 장치 설명은 gs-backend/Lazy.js
// 이 파일은 job 서버에만 올라간다(하위 폴더라 직결 서버·시험 도구는 읽지 않고 원본 파일을 그대로 쓴다).
var LAZY_BASE_ = "https://job.netax.kr/app/lazy/";
var LAZY_MODS_ = {
  nextools: {"k":"text","h":"fd8d0b62c1c41e1bb50651d117d4ce67858dbb25756449518069389923576052","f":"nextools.fd8d0b62c1c41e1b.txt","c":471757},
  engine: {"k":"text","h":"79efaa669ebe3ed67f770bab379e3a02946a7d35c4e7b5184309c5b6f1868d73","f":"engine.79efaa669ebe3ed6.txt","c":1254781},
  night: {"k":"js","h":"7b4ef76c043875efb72dab6a5b67d7fec74b97337c9cbc249d97205f49f359c2","f":"night.7b4ef76c043875ef.txt","c":700636},
  docread: {"k":"js","h":"21ed87401f4e6853a359d302b7b7933925538a7d85c84bd39fa52699d9a4dc6e","f":"docread.21ed87401f4e6853.txt","c":608940},
  caseproc: {"k":"js","h":"ed719ef36a0bcfbc2a9cdd4919f43002af87c26a49e07c0c26bd1bb571555e37","f":"caseproc.ed719ef36a0bcfbc.txt","c":1772782},
  rare: {"k":"js","h":"a1478aedbf17c55be84f5017eab6ee412f2fd4329c8fdceff8b232c5c49d95f6","f":"rare.a1478aedbf17c55b.txt","c":264738},
  gate: {"k":"js","h":"0f9fc4b0dfb9794d018d23b1192fda87c785c82fd5acc7a053dad1a249f056ae","f":"gate.0f9fc4b0dfb9794d.txt","c":145536},
  desk: {"k":"js","h":"e2cf79e3b528bcd07fc9a174cb56e570284fffd60059be0ec2a3993333478ee3","f":"desk.e2cf79e3b528bcd0.txt","c":157481},
  ledger: {"k":"js","h":"8461a23fb03d35bc09472ad1f5199ce92339354497b946c958a7c2a0bab30f55","f":"ledger.8461a23fb03d35bc.txt","c":359225},
  nex: {"k":"js","h":"e177f3715b164e356b406d53911cf6455853ad0b99084360e81ea89c26a3a176","f":"nex.e177f3715b164e35.txt","c":294842}
};
var LAZY_NAMES_ = {
  night: ["commSeamHealth_","commSeamList_","dg_add_","dg_alertOn_","dg_alertOpen_","dg_alertRound_","dg_alertSend_","dg_alertsSet_","dg_alerts_","dg_answer_","dg_badSet_","dg_beat_","dg_book_","dg_cell_","dg_ctx_","dg_deploy_","dg_dir_","dg_errs_","dg_file_","dg_fmt_","dg_free_","dg_inCase_","dg_items_","dg_judge_","dg_known_","dg_lim_","dg_list_","dg_logDone_","dg_mail_","dg_mark_","dg_ms_","dg_newRound_","dg_night_","dg_no_","dg_notes_","dg_num_","dg_off_","dg_open_","dg_pcs_","dg_pick_","dg_props_","dg_put_","dg_put_web_","dg_read_","dg_remind_","dg_reports_","dg_roundRow_","dg_run_","dg_safe_","dg_savedGone_","dg_saved_","dg_serve_","dg_stateSet_","dg_state_","dg_status_","dg_syncDue_","dg_sync_","dg_tail_","dg_techName_","dg_techRes_","dg_tech_","dg_test_","dg_up_","dg_web_","dg_write_","dg_ymd_","envAdmrulList_","envCalendar_","envCfTry_","envDbJson_","envDiffArticles_","envDue_","envEnsureTrigger_","envFetch_","envFlagged_","envFolder_","envHash_","envImpactedFns_","envKeyForget_","envKeyLastOk_","envKeyNightly_","envKeyRecheck_","envKeySet_","envKeyStatus_","envKeyTell_","envLawArticleHashes_","envLawDbDir_","envLawGaps_","envLawVersions_","envMoreSoon_","envNewsMoleg_","envNewsNts_","envNewsRss_","envNewsTxt_","envOutageMark_","envPrecRetry_","envReadJson_","envRecent_","envScrubKeys_","envSmsBalanceRecord_","envSmsBalanceTell_","envSmsBalanceView_","envSolapiBalance_","envStripHtml_","envTechCheck_","envToday_","envWatchForReport_","envWatchForms_","envWatchLast_","envWatchLaws_","envWatchList_","envWatchNews_","envWatchPrecedents_","envWatchRefs_","envWriteJson_","envYmdAgo_","jt_ask_","jt_bad_","jt_corpus_","jt_dates_","jt_flat_","jt_gemLaw_","jt_gem_","jt_line2_","jt_line_","jt_loose_","jt_model_","jt_nums_","jt_on_","jt_report_","jt_run_","jt_slip_","jt_tool_","knhAddDays_","knhAuditGuides_","knhAuditTemplates_","knhBase_","knhCaseMaterial_","knhCaseRows_","knhChangeRatio_","knhCitationKeys_","knhClsCheck_","knhClsNightly_","knhClsPointers_","knhClsWords_","knhCountUse_","knhCoverage_","knhCurrencyCtx_","knhCurrency_","knhDaysBetween_","knhDeadlineDates_","knhDecide_","knhDecisions_","knhDir_","knhDispatch_","knhDocCurrencyNow_","knhDocFacts_","knhFindFile_","knhFolder_","knhForReport_","knhIdxAddCurrency_","knhIdxBrief_","knhIdxCompare_","knhIdxEntry_","knhIdxForScreen_","knhIdxGather_","knhIdxGist_","knhIdxIsItem_","knhIdxListing_","knhIdxMeta_","knhIdxMod_","knhIdxNightly_","knhIdxReadFile_","knhIdxRoots_","knhIdxSubs_","knhIdxSync_","knhIdxTitle_","knhIdxTouch_","knhItemCites_","knhItemDates_","knhItemFacts_","knhItemScore_","knhItemTerms_","knhItemVolatile_","knhJudgeDecide_","knhJudgeDecisions_","knhJudge_","knhLawChanges_","knhLawConfirmKey_","knhLawConfirmMap_","knhLawConfirm_","knhLawLabel_","knhLawReview_","knhLedger_","knhListFiles_","knhMask_","knhMd5_","knhNightly_","knhNow_","knhPaidGaps_","knhParseIndex_","knhPickIntake_","knhProposalDetail_","knhProposals_","knhRaiseDecisions_","knhReadJson_","knhStatusOf_","knhStripHeader_","knhSub_","knhSyncFromGithub_","knhTaxItemRead_","knhTaxItemsAll_","knhTaxItemsSearch_","knhTotals_","knhTplApplyStamp_","knhTplParseStamp_","knhTplStampDesc_","knhTplStampLine_","knhTplStampText_","knhTplVer_","knhUses_","knhWriteJson_","knhYmd_","lawVisionRun_","nxCmpAct_","nxCmpAns_","nxCmpCount_","nxCmpFetch_","nxCmpFolder_","nxCmpHttp_","nxCmpItem_","nxCmpJTool_","nxCmpKeep_","nxCmpLoad_","nxCmpMax_","nxCmpMemo_","nxCmpName_","nxCmpNum_","nxCmpOne_","nxCmpPay_","nxCmpPrint_","nxCmpQRound_","nxCmpQTool_","nxCmpRead_","nxCmpReady_","nxCmpRun_","nxCmpSend_","nxCmpSkip_","nxCmpSnap_","nxCmpState_","nxCmpStep_","nxCmpSum_","nxCmpTake_","nxCmpTeamRound_","nxCmpTool_","nxCmpUsed_","nxCmpUses_","nxCmpWas_","nxCmpWrite_","runEnvWatchMoreBody_","runEnvWatchNightlyBody_","runEnvWatch_","runSysAuditAiNightlyBody_","runSysAuditAiRetryBody_","si_beforeShip_","si_book_","si_briefLine_","si_cands_","si_closedBy_","si_cycleForNight_","si_cycleOf_","si_cycleSet_","si_cycleToFile_","si_cycle_","si_days_","si_effectWhy_","si_get_","si_group_","si_isOut_","si_manual_","si_markIds_","si_markShipped_","si_measured_","si_nextId_","si_night_","si_norm_","si_num_","si_owners_","si_proved_","si_read_","si_seedRows_","si_set_","si_shipWhy_","si_skipMap_","si_summarize_","si_summary_","si_sync_","si_teamId_","si_team_","si_today_","si_urgentTg_","si_who_","si_work_","si_writeTop_","si_write_","sv_autoOk_","sv_beats_","sv_briefLine_","sv_bundle_","sv_byHand_","sv_cands_","sv_card_","sv_care_","sv_days_","sv_decide_","sv_decisions_","sv_file_","sv_itemText_","sv_loop_","sv_now_","sv_perf_","sv_ranAt_","sv_readJson_","sv_sentMap_","sv_tgButton_","sv_tick_","sv_words_","sv_writeJson_","sv_ymd_","sysAuditAiChunks_","sysAuditAiNightly_","sysAuditAiPrompt_","sysAuditAiRunNow_","sysAuditAiTransient_","sysAuditCitations_","sysAuditCollectFiles_","sysAuditEnsureTrigger_","sysAuditFeatureDiffText_","sysAuditFeatureDiff_","sysAuditFeatureList_","sysAuditFeatureRecord_","sysAuditFlaggedAuditData_","sysAuditFlaggedForPaid_","sysAuditGuard_","sysAuditHash_","sysAuditLaw_","sysAuditMaskClient_","sysAuditNightly_","sysAuditNow_","sysAuditParseAi_","sysAuditPathCheck_","sysAuditPathData_","sysAuditPathResolver_","sysAuditPrefixRoutes_","sysAuditReadJson_","sysAuditReportFolder_","sysAuditReportMd_","sysAuditResult_","sysAuditRules_","sysAuditRunAi_","sysAuditRunNow_","sysAuditSave_","sysAuditScreenActions_","sysAuditServerActions_","sysAuditStale_","sysAuditSummary_","sysAuditToolNames_","sysAuditWalk_"],
  docread: ["ctCompare_","ctDates_","ctKorAmt_","ctMoneyAfterAny_","ctMoneyAfter_","ctMoneyList_","ctNum_","ctParseBroker_","ctParseContract_","ctParseDealReport_","ctSplit_","ctUniqueSubset_","ctYmd_","docAcctHistoryMd_","docAcctHistoryParse_","docAmendReturnParse_","docAmtList_","docAppealDocParse_","docApprCompCases_","docAppraisalParse_","docBankChainRows_","docBankDateFix_","docBankSlipParse_","docBankStmtAppRows_","docBankStmtCheck_","docBankStmtDelimRows_","docBankStmtKindAmtRows_","docBankStmtNum_","docBankStmtParse_","docBankStmtRow_","docBankStmtSplit_","docBankStmtTableRows_","docBldStdCalcParse_","docBundleCuts_","docBundleSplit_","docBundleTitleFam_","docCremationFeeParse_","docDateIso_","docDealCompareMd_","docDealDetect_","docDealMd_","docDealParseOne_","docDealParseText_","docDealStrong_","docDepositSlipParse_","docDetectType_","docEstimateParse_","docExpropCertParse_","docFiledReturnKind_","docFiledReturnToMarkdown_","docFinAssocParse_","docFinStmtParse_","docFrColumnChains_","docFrGainChain_","docFrLabelValues_","docFrProgressive_","docFuneralBillDetail_","docFuneralListParse_","docFuneralPayStmt_","docFuneralSegAmt_","docFuneralSegRun_","docFuneralSegments_","docFuneralSlipTotals_","docFuneralStatementParse_","docGiftContractParse_","docGiftPropertyBlock_","docHeirAgreeParse_","docImmigrationParse_","docInhDivShares_","docInhDivisionParse_","docInstallmentParse_","docInterestCalcParse_","docInterviewParse_","docIsChecklist_","docIsReferenceText_","docItemRows_","docKrAmount_","docKrMoney_","docKvTable_","docLabelAmt_","docLeaseHistParse_","docLoanParse_","docMarriageParse_","docMaterialListParse_","docMdTable_","docMedBillMd_","docNdDates_","docNdWon_","docNewKinds2Parse_","docNewKindsMd_","docNewKindsParse_","docNicheContractParse_","docNk2Head_","docNk2Warn_","docNk2Won_","docNum_","docOcrRetry_","docOfficetelStdParse_","docOverseasParse_","docOwnChangeParse_","docParseBizReg_","docParseCapturedText_","docParseFamily_","docParseFile_","docParseFiledReturn_","docParseImage_","docParseLocalPayment_","docParseMulti_","docParsePayment_","docParseReceipt_","docParseText_","docPassbookParse_","docPoaParse_","docPropQueryBldRows_","docPropQueryLandRows_","docPropQueryParse_","docRealPriceParse_","docRealPriceRows_","docReconParse_","docRegDoneParse_","docRegFeeSlipParse_","docRegressFile_","docRegressFingerprint_","docRegressHash_","docRegressParseNow_","docRegressRunNightly_","docRegressSetBaseline_","docRemitConfirmParse_","docRrnInfo_","docSettlementParse_","docSimpleReceiptParse_","docStampParse_","docTaxNoticeParse_","docToMarkdown_","docTransferConfirmParse_","docTxRows_","docWorkContractParse_","docWorkTitle_","docYmdKr_","docYmd_","ihDate_","ihDetect_","ihNum_","ihParseCar_","ihParseDeath_","ihParseDebt_","ihParseInsurance_","ihParseQuery_","ihParseRetirePay_","ihParse_","ihToMarkdown_","ihYmd_","jmAddrComma_","jmDateList_","jmEdit_","jmHistoryByRowNo_","jmHistory_","jmMembers_","jmPages_","jmParse_","jmReasonOf_","jmResidences_","jmRowReason_","ldAfter_","ldAreas_","ldChanges_","ldDates_","ldDetect_","ldDongs_","ldFinishBuilding_","ldFloors_","ldNum_","ldOwnerName_","ldOwners_","ldParseBuilding_","ldParseLand_","ldToMarkdown_","ldYmd_","ovDateCtx_","ovIsColHead_","ovIsSignLine_","ovLabelVal_","ovLblCls_","ovNum_","ovParseAppraisal_","ovParseDeed_","ovParseInvoice_","ovParsePurchaseAgr_","ovParseSettlement_","ovParseTaxPay_","ovTaxAgency_","ovToMarkdown_","ovUsDate_","ovUsDates_","registryAssign_","registryClusters_","registryEvents_","registryParse","registryParseFile_","registryParseOne_","registryRankGaps_","registryRecoverOrphans_","registryRepairCauses_","registryStripHeader_","registryToMarkdown_"],
  caseproc: ["akArchiveMd_","akCasesWithKey_","akGiftTaxable_","akKeyFile_","akLoadKey_","akNoSourceDocs_","akOldTransferDate_","akParseFormResult_","akPaySlipAmount_","akProcessAudit_","akProg_","akQuestionKind_","akReadCase_","akResultFolder_","akResultOldFolders_","akReturnOwner_","akRunCase0_","akRunCase_","akSame_","akSandbox_","akSaveSt_","akToolValues_","akTrace_","akTransferEngine_","akTransferInputs_","akUsable_","akZeroReturn_","answerKeyDraft_","answerKeyForReport_","answerKeyGet_","answerKeyLast_","answerKeyRun_","answerKeySave_","answerKeyTrace_","caseProc0_","caseProcAdvisoryItems_","caseProcAgeAt_","caseProcAlreadyFiled_","caseProcAppealSummary_","caseProcApplyLog_","caseProcApply_","caseProcBaseCands_","caseProcBaseDateCands_","caseProcBaseDateCheck_","caseProcBasic0_","caseProcBasic_","caseProcBlockingWarns_","caseProcBundleCands_","caseProcBundlePages_","caseProcBundleParts_","caseProcCalcCut_","caseProcCalcHints_","caseProcCalcIn_","caseProcCalcVals_","caseProcCalc_","caseProcCashGift_","caseProcChatTexts_","caseProcCleanCands_","caseProcCleanName_","caseProcDateCheck_","caseProcDocSignalsFrom_","caseProcDongHoOf_","caseProcDueSame_","caseProcDue_","caseProcDupDrop_","caseProcEvTypes_","caseProcEvidenceBaseDates_","caseProcEvidenceParties_","caseProcEvidence_","caseProcExpandBundles_","caseProcFactsView_","caseProcFiles0_","caseProcGiWhy_","caseProcGiftClass_","caseProcGiftInhFacts_","caseProcGiftRetWhy_","caseProcGraspCheck_","caseProcGraspMore_","caseProcGrasp_","caseProcHasFiled_","caseProcHypTexts_","caseProcInhAssetItems_","caseProcInhBankRoute_","caseProcInhClaimGifts_","caseProcInhDeedHeirs_","caseProcInhFacts0_","caseProcInhHeirSet_","caseProcInhSepDiv_","caseProcInhSpouse_","caseProcIntakeText_","caseProcIsAdvisory_","caseProcIsLandKind_","caseProcIsOutputDocFor_","caseProcJoinPages_","caseProcKrAmount_","caseProcKrDate_","caseProcLedger_","caseProcLogLines_","caseProcLooksAddr_","caseProcLooksMemo_","caseProcLooksTranslation_","caseProcLotOf_","caseProcMemoCands_","caseProcMemoCross_","caseProcMemoFactCands_","caseProcMemoTexts_","caseProcNameClaims_","caseProcNameTax_","caseProcNewDocChecks_","caseProcNexFindFile_","caseProcNexSimilar_","caseProcNexView_","caseProcNm_","caseProcNoteUsed_","caseProcNumPrint_","caseProcOpenInputs_","caseProcOutput_","caseProcOverseasFacts_","caseProcOverseasOrig_","caseProcOverview0_","caseProcOverview_","caseProcPageMark_","caseProcParagraphs_","caseProcParsed_","caseProcPdfApply_","caseProcPdfPlan_","caseProcPdfReflat_","caseProcPersonIn_","caseProcPriorEventByName_","caseProcPriorGiftWhy_","caseProcReadListSave_","caseProcReadListStem_","caseProcReadList_","caseProcReadScope_","caseProcReferenceDocs_","caseProcRenamePlan_","caseProcReviewDoc_","caseProcRouteLines_","caseProcRrnCross_","caseProcSamePlace_","caseProcSavePdf_","caseProcSave_","caseProcScanCands_","caseProcScanSaved_","caseProcScanSeq_","caseProcScanUnique_","caseProcScenarioSet_","caseProcScenario_","caseProcSepTax_","caseProcSplitCands_","caseProcSplitDirs_","caseProcSplitPages_","caseProcSplitSaved_","caseProcStatus_","caseProcSubmitPlan_","caseProcSubmitSave_","caseProcSupplyOf_","caseProcSyncTaxpayer_","caseProcTableBankDocs_","caseProcTableBankResult_","caseProcTableBankSeen_","caseProcTool_","caseProcUnzipAll_","caseProcUnzipFolderOf_","caseProcUsd_","caseProcUserView_","caseProcValueUndo_","caseProcZipEntries_","caseProcZipPresence_","cpAnswerValueNorm_","cpBldStructName_","cpBldUseNo_","cpBuilding_","cpEumLand_","cpLandUse_","cpNexPrereadWake_","cpOcrBatch_","cpOcrProbe_","cpOutsideOne_","cpPermitApplies_","cpReadRouteGas_","cpSecuredBuilding_","cpZone_","cpfAccountKey_","cpfAssetFullKey_","cpfAssetKey_","cpfAssetParts_","cpfBadName_","cpfBankName_","cpfBankRow_","cpfBlankTemplateHelp_","cpfCheckOf_","cpfCommon_","cpfCompFacts_","cpfCompKind_","cpfCouples_","cpfCreditorAddr_","cpfDate_","cpfFile_","cpfFromResult_","cpfKeysFinish_","cpfLabelKind_","cpfLikelyName_","cpfMask_","cpfName_","cpfNormalize_","cpfNounLike_","cpfNum_","cpfOcrConf_","cpfPageAt_","cpfPageMarks_","cpfPayerDeals_","cpfPersonKey_","cpfPipeRows_","cpfRegHeads_","cpfRegLists_","cpfRoadKey_","cpfRowValue_","cpfShare_","cpfSheetRows_","cpfTextRows_","cxAiJudgedList_","cxAiOn_","cxAiReportFrom_","cxAkSame_","cxAk_","cxAnswerRecord_","cxAskOrder_","cxBindCheckGI_","cxBindCheck_","cxBindGI_","cxBind_","cxCallAi_","cxCaseRows_","cxCaseSummary_","cxContextFor_","cxContractList_","cxContracts_","cxCopyKey_","cxDateOk_","cxDateWeight_","cxDays_","cxDocTextByName_","cxEstateRoster_","cxFactsFromParsed_","cxFacts_","cxFilesIn_","cxFolderChars_","cxGiftWindows_","cxGraphCheck_","cxGraph_","cxHash_","cxHoldDelta_","cxInhSummary_","cxInlineTransfer_","cxIssueText_","cxIssuesFromItems_","cxJudgeField_","cxJudge_","cxKindOf_","cxLawChecks_","cxLeaseAtDeath_","cxLogUserAnswer_","cxMarkCopies_","cxMask_","cxModelFor_","cxMoneyKinds_","cxMoneyLinks_","cxNormV_","cxOtherGifts_","cxOwnerAssets_","cxParseAnswers_","cxPersonChecks_","cxReadCase_","cxRefind_","cxRegRows_","cxRelEvidenceText_","cxRelEvidence_","cxResolve0_","cxResolve_","cxRole_","cxSetPath_","cxShape_","cxSnippets_","cxSpecialHints_","cxSupport_","cxSure_","cxTimeOrder_","cxTrJudgeMaterials_","cxValVariants_","cxValidAnswer_","cxWeighDateItems_","cxYears_","cxaCardByWords_","cxaCardOf_","cxaGuessTax_","cxaMerge_","cxaNormV_","cxaTax_","cxaTrAssetField_","cxgCalcFields_","cxgEdit1_","cxgFactNum_","cxgFieldKind_","cxgFrac_","cxgName_","cxgNorm_","cxgNumOrDate_","cxgSame_","cxgScope_","cxgSubject_","cxgValueCheck_","cxgValueFields_","cxgValueOf_","cxmtBankLines_","cxmtBank_","cxmtChk_","cxmtContractPays_","cxmtDate_","cxmtDays_","cxmtDedupPays_","cxmtFileKey_","cxmtGroupKey_","cxmtName_","cxmtNum_","cxmtOtherDoc_","cxmtOwnerLines_","cxmtPersonName_","cxmtRecHead_","cxmtReceipts_","cxmtSameAsset_","cxmtSameBank_","cxmtSum_","cxmtSure_","cxmtTransferor_","cxmtWon_","famAddY_","famApplyEstatePriors_","famAutoEstatePrior_","famAutoPriorGift_","famCases_","famChainInputs_","famChainRun_","famChildrenOf_","famCorpFacts_","famCorpFill_","famCorpSet_","famCorp_","famDebt_","famDrop_","famEmpty_","famEvents_","famFile_","famGenSkip_","famGiftDue_","famGiftReturn_","famGiftValue_","famHas_","famHoldings_","famIsGift_","famIsMinorAt_","famKept_","famKeyOf_","famLoad_","famLoanGifts_","famLog_","famMutate_","famName_","famNorm_","famNum_","famOwn_","famParentsOf_","famPct_","famPersonSet_","famPerson_","famPlanCompute_","famPlanLines_","famPlanRun_","famPriorForEstate_","famPriorGifts_","famPut_","famSaleNorm_","famSame_","famShareSet_","famSpecial_","famSplitSpecial_","famSpouseOf_","famTimeline_","famTransferSet_","famView_","famWon_","famYmd_","ocrbCaseFolders_","ocrbCopyDup_","ocrbDupKeys_","ocrbFill_","ocrbImgSuspect_","ocrbKind_","ocrbLate_","ocrbPdfPages_","ocrbSaveTick_","ocrbSave_","ocrbThinMemory_","ocrbVisOne_","ocrbVisPages_","ocrbWalk_","tcApprItemFor_","tcAreaUnitRows_","tcBankFileText_","tcBankRowKey_","tcBankStmtCost_","tcBankStmtIncome_","tcBlobText_","tcBundleHay_","tcBundleSplitAll_","tcBytesLatin1_","tcCfbOpen_","tcCompObjBizLot_","tcCompObjByKind_","tcCompObjCat_","tcCompObjGroups_","tcContractItems_","tcContractParties1_","tcCopyMarks_","tcCostLedger_","tcCostSane_","tcCostTextItems_","tcCostVerdict_","tcCtCheckWhy_","tcDealChain_","tcGiftReturnParse_","tcHoldingLine_","tcHoldings_","tcInflateRaw_","tcJaegyeolParse_","tcJoinCands_","tcKrMoney_","tcLoanRepayParse_","tcLooksBankText_","tcMarkAcqCause_","tcMatMul_","tcMedBillParse_","tcMedPayRows_","tcMedSummaryParse_","tcMimeFix_","tcObjectionDetail_","tcOcrBigImage_","tcPageSrc_","tcPdfConvName_","tcPdfConvPhotos_","tcPdfImgFill_","tcPdfImgPageList_","tcPdfOnePage_","tcPdfPages_","tcPdfTok_","tcPdfVariant_","tcPptxText_","tcPriorCalcParse_","tcRegAcqFill_","tcShareLots_","tcShareSplit_","tcShareTxt_","tcSheetGridKeep_","tcSheetGridText_","tcSheetText_","tcValuationStmtParse_","tcVisionOcr_","tcWorkDoc_","tcWorkLink_","tcZipBlobsText_","tcZipSibs_","tcZipText_","tc_docText_","tc_ruleTransferFactsRaw_","trcAnsLoad_","trcAnsSet_","trcApplyAns_","trcApply_","trcCause_","trcClassOptions_","trcCompCands_","trcCost_","trcDigits_","trcEngNameSame_","trcEngineInputsBySeller_","trcEngineInputs_","trcFromEvidence_","trcHouseUse_","trcMigrate_","trcMixedHouse_","trcNeedScanFocus_","trcNeedsSummary_","trcNeeds_","trcNum_","trcOfficetel_","trcOfficialStd_","trcOtherCaseGiftCands_","trcOutside_","trcOverseasPeople_","trcOverseasRes5_","trcOverseas_","trcOverview_","trcPad_","trcProvClass_","trcQuestions_","trcResYears_","trcShareAssets_","trcShareFrac_","trcStdQuestion_","trcStore_","trcSummaryToOv_"],
  rare: ["adjAreaLookupTool_","caseProcAdjAreaAt_","caseProcAdjL_","caseProcAdjMatch_","caseProcAdjOldName_","caseProcAdjTok_","consultRunQueue","consultSttWatch","consult_again_","consult_appendTr_","consult_brief_","consult_buildMd_","consult_chunk_","consult_cleanupOld_","consult_consent_","consult_finish_","consult_geminiMime_","consult_geminiUpload_","consult_gemini_","consult_header_","consult_inboxFolder_","consult_inboxList_","consult_inboxMove_","consult_loadJob_","consult_logToCase_","consult_mdSummary_","consult_mmss_","consult_prependToRequest_","consult_publicJob_","consult_readTr_","consult_runQueue_","consult_safeId_","consult_saveAudio_","consult_saveJob_","consult_scheduleRun_","consult_status_","consult_sttBusy_","consult_sttDone_","consult_sttHold_","consult_sttLen_","consult_sttParts_","consult_sttPush_","consult_sttSeg_","consult_sttServe_","consult_sttShare_","consult_sttStep_","consult_sttStop_","consult_sttSum_","consult_sttSummarize_","consult_sttTake_","consult_sttText_","consult_sttUrl_","consult_sttUseSave_","consult_sttUse_","consult_sttUwItem_","consult_sttYm_","consult_sumPrompt_","consult_summarize_","consult_tmpFolder_","consult_trFile_","consult_transcribeSeg_","consult_work_","consult_writeOut_","formIndexLoad_","formNeeds_","hpBody_","hpBuild_","hpEsc_","hpIndex_","hpInline_","hpPage_","hpParse_","hpPath_","hpPlain_","hpShell_","hpShort_","hpSitemap_","hpSlug_","hpTail_","hpUrl_","hpWords_","hpost_","hpost_checkPost_","hpost_check_","hpost_commit_","hpost_file_","hpost_folder_","hpost_get_","hpost_gh_","hpost_guide_","hpost_key_","hpost_list_","hpost_live_","hpost_names_","hpost_outCheck_","hpost_outMark_","hpost_outSave_","hpost_outWrite_","hpost_publish_","hpost_save_","hpost_site_","hpost_text_","hpost_today_","hpost_unpublish_","judgeAskSync_","judgeCalcCatalog_","judgeCalcField_","judgeCatalog_","judgeFieldGroup_","judgeFieldNorm_","judgeFieldsOf_","judgeFnBody_","judgeListApi_","judgePrefill_","nxFindJudgment_","poaAgent_","poaBuildMd_","poaClient_","poaDot_","poaFindNotice_","poaMake_","poaMaskRrn_","poaNeed_","poaNexTool_","poaNoticeParse_","poaSigned_","poaStatus_","poaSubmitted_","poaToday_","poa_dispatch_","taxGapBuild_","taxGapFolder_","taxGapFromCase_","taxGapList_","taxGapNow_","taxGapParse_","taxGapRead_","taxGapSave_","taxGapStamp_","taxGapTool_","taxpayerBulkFix_","taxretMake_","taxret_dispatch_","topic_","topic_add_","topic_archive_","topic_collect_","topic_edit_","topic_field_","topic_fix_","topic_folder_","topic_guide_","topic_id_","topic_key_","topic_kind_","topic_list_","topic_mark_","topic_read_","topic_score_","topic_source_","topic_today_","topic_write_","tpfCandidates_","tpfLastResult_","tpfResolveOne_","tpfSave_","txrAgent_","txrCalcs_","txrCheckAmounts_","txrFill_","txrFmt_","txrIsForm_","txrMake_","txrNF_","txrNexTool_","txrPerson_","txrPick_","txrRow_","txrRuns_","txrToday_","uwAddD_","uwCaseSum_","uwCaseWeeks_","uwCases_","uwCycle_","uwGapD_","uwGuideLine_","uwGuide_","uwReset_","uwSend_","uwStageNow_","uwStage_","uwSubLeft_","uwUnits_","uwWatchNightly_","uwWatch_","uwWhen_","ydkAcqJob_","ydkAddrJob_","ydkAssetBtn_","ydkDocOk_","ydkDrivePath_","ydkEditTextAt_","ydkFilingSteps_","ydkFindWin_","ydkHtxJob_","ydkJibun_","ydkKindStep_","ydkLinkEntry_","ydkLinkKey_","ydkLooseMatch_","ydkMonthEndPlus_","ydkNewWins_","ydkNorm_","ydkOpenDlg_","ydkParseJibun_","ydkPenaltyJob_","ydkPlanGift_","ydkPlanInh_","ydkRemote_","ydkRoadKey_","ydkRun1_","ydkRun_","ydkSelectJob_","ydkTodayKst_","ydkTypeCheck_","ydk_autorun_","ydk_dict_","ydk_dispatch_","ydk_find_","ydk_htxUpload_","ydk_htxVerify_","ydk_nex_","ydk_plan_","ydk_pressApproved_","ydk_winNone_","ydk_winPick_"],
  gate: ["freeAi_engine_","freeAi_entry_","freeAi_flat_","freeAi_has_","freeAi_joText_","freeAi_json_","freeAi_law_","freeAi_num_","freeAi_quota_","freeAi_serve_","freeAi_today_","freeBackup_","freeBackup_on_","freeBackup_stuck_","freeCf_ask_","freeCf_day_","freeCf_neurons_","freeCf_ready_","freeCf_use_","freeFlow_busy_","freeFlow_read_","freeFlow_sheet_","freeGateBlur_","freeGateCheck_","freeGateCommon_","freeGateDates_","freeGateEsc_","freeGateFind_","freeGateJo_","freeGateLawDays_","freeGateMask_","freeGateNameShape_","freeGateNames_","freeGateNorm_","freeGateNotName_","freeGateNumRules_","freeGateOwn_","freeGateRound_","freeGateTight_","freeGateWon_","freeNight_blank_","freeNight_casePrompt_","freeNight_case_","freeNight_doc_","freeNight_docs_","freeNight_files_","freeNight_give_","freeNight_guidePrompt_","freeNight_guide_","freeNight_judge_","freeNight_load_","freeNight_log_","freeNight_make_","freeNight_pick_","freeNight_read_","freeNight_save_","freeNight_take_","freeNight_view_","gd_answer_","gd_ask_","gd_book_","gd_by_","gd_connGo_","gd_direct_","gd_drop_","gd_edit_","gd_end_","gd_err_","gd_expire_","gd_fill_","gd_handOver_","gd_handTick_","gd_id_","gd_left_","gd_model_","gd_noSrc_","gd_no_","gd_note_","gd_open_","gd_orderBack_","gd_order_","gd_put_","gd_reviewItem_","gd_reviewSay_","gd_review_","gd_say_","gd_tell_","gd_urgent_","gd_useLine_","geminiAsk_","geminiAsk_answer_","geminiAsk_clean_","geminiAsk_flow_","geminiAsk_free_","geminiAsk_make_","geminiAsk_result_","gk_","gk_addrRe_","gk_addr_","gk_back_","gk_caseBack_","gk_case_","gk_code_","gk_docs_","gk_give_","gk_head_","gk_josa_","gk_keyOf_","gk_mask_","gk_new_","gk_rx_","gk_sidoOf_","gk_swap_","gk_town_","gk_wrap_","gm_count_","gm_guide_","gm_howOf_","gm_isLaw_","gm_lawAsk_","gm_pace_","nameWordIs_","nameWordPart_"],
  desk: ["NXF_NONE_","handleLookupOfficetelPrice","ntfAsk_","ntfFaint_","ntfGrades_","ntfLaw_","ntfNoSift_","ntfOne_","ntfPull_","ntfRank_","ntfSafe_","ntfSide_","ntfSiftOn_","ntfSift_","ntfTitleHit_","ntfTokens_","ntfWords_","ntmFile_","ntmIndex_","ntmKey_","ntmLoad_","ntmSplit_","ntmUnique_","ntsFindDoc_","ntsFind_","ntsMntcHit_","ntsMntcRefresh_","ntsMntcText_","nxfCheck_","nxfForms_","nxfGate_","nxfLeft_","nxfList_","nxfNexTool_","nxfNorm_","nxfPrefillOld_","nxfPrefill_","nxfResolve_","nxfRestore_","nxfSave_","nxfSkeleton_","nxfStripNotes_","nxfTemplate_","nxfUnmask_","nxfcCase_","nxfcMark_","nxfcMarks_","nxfcProps_","nxfcStatus_","nxfc_","ofcpFileId_","ofcpNorm_","ofcpPickYear_","ofcpSidoList_","ofcpYearFolders_","receiptSms_auth_","receiptSms_caseInfo_","receiptSms_checkFile_","receiptSms_ctx_","receiptSms_doPost_","receiptSms_findPhones_","receiptSms_fmtPhone_","receiptSms_list_","receiptSms_memoLoad_","receiptSms_memoSave_","receiptSms_nameOf_","receiptSms_placeOfFolder_","receiptSms_place_","receiptSms_prepare_","receiptSms_readView_","receiptSms_read_","receiptSms_savePhone_","receiptSms_sendMms_","receiptSms_sendTest_","receiptSms_send_","receiptSms_when_","sfAgentRrnMasked_","sfAgentRrnSave_","sfAgentRrn_","sfCalAdd_","sfCalDelete_","sfCalTimes_","sfCalUpdate_","sfClassify_","sfCopyItem_","sfDot_","sfExtLog_","sfExtStats_","sfFieldKo_","sfFill_","sfFpCaseOut_","sfFpCases_","sfFpChain_","sfFpDest_","sfFpFreeName_","sfFpGet_","sfFpInfo_","sfFpJournal_","sfFpLog_","sfFpMove_","sfFpNames_","sfFpRootId_","sfFpSubFolder_","sfFpSubs_","sfFpSystem_","sfFpText_","sfFpUndo_","sfMailGet_","sfMailSave_","sfMailSuggestCases_","sfMimeOf_","sfNum_","sfRow_","sfSources_","sfSplitKey_","sfToday_","sfUnzipToFolder_","sfValue_","sf_dispatch_","sform_dispatch_","sysAdminBeforeSave_","sysAdminClaudeRuleTier_","sysAdminClaudeRuleUse_","sysAdminFileInfo_","sysAdminFolderLabel_","sysAdminKindOf_","sysAdminList_","sysAdminNewBm_","sysAdminOrgGet_","taxOfficeFromAddress_","taxOfficeSplitAddr_","taxOffice_lookup_"],
  ledger: ["caseFlowEvidence_","caseFlowRound_","ledgerAdjFill_","ledgerAdvBrief_","ledgerAdvByObject_","ledgerAdvFacts_","ledgerAdvGaps_","ledgerAdvList_","ledgerAdvPut_","ledgerAliasRow_","ledgerAnsRead_","ledgerAnsSrcText_","ledgerAnsWrite_","ledgerApi_","ledgerApplyClass_","ledgerAskInner_","ledgerAsk_","ledgerAssetDrop_","ledgerAssetGone_","ledgerAssetRows_","ledgerBatch_","ledgerBlurAnswer_","ledgerBlurAsk_","ledgerBlurClose_","ledgerBlurFind_","ledgerBlurOff_","ledgerBlurPic_","ledgerBlurPick_","ledgerBlurPut_","ledgerBlurSpans_","ledgerBlurTargets_","ledgerCalcGiftInh_","ledgerCalcRun_","ledgerCalcState_","ledgerChainPut_","ledgerCloseAllOpen_","ledgerCloseByLabel_","ledgerCompare_","ledgerCutKeys_","ledgerDecide_","ledgerDocGone_","ledgerDocGuess_","ledgerDocNamed_","ledgerDocRoles_","ledgerDocUse_","ledgerEmpty_","ledgerEnumGuess_","ledgerEnumOf_","ledgerEstimate_","ledgerEvKey_","ledgerEvOwner_","ledgerEvProposeFromAsk_","ledgerEvPutInner_","ledgerEvToolHas_","ledgerEvVal_","ledgerEvWhere_","ledgerFile_","ledgerFilledPath_","ledgerFinUnsure_","ledgerFindOpenPath_","ledgerFixHistMigrate_","ledgerFixHist_","ledgerFixPath_","ledgerFlowAdoptInner_","ledgerFlowBrief_","ledgerFlowDiff_","ledgerFlowKind_","ledgerFlowRows_","ledgerFlowSnap_","ledgerFlowView_","ledgerFolder_","ledgerFromCaseWrite_","ledgerFromGas_","ledgerFromGiftInh_","ledgerGiftFilledRead_","ledgerGiftFilledWrite_","ledgerGiftFromOvEdit_","ledgerGiftInput_","ledgerGiftKind_","ledgerGiftOvSync_","ledgerGoneFilter_","ledgerGoneSame_","ledgerHeirs_","ledgerHistTrim_","ledgerHypAdd_","ledgerHypClaims_","ledgerHypMapFor_","ledgerHypMap_","ledgerHypPut_","ledgerHypVsCalcInner_","ledgerImportLegacy_","ledgerInhInput_","ledgerInqStatus_","ledgerJudgeEvWant_","ledgerJudgeInput_","ledgerJudgeLabel_","ledgerJudgeRun_","ledgerKbAdopt_","ledgerKbBuild_","ledgerKbDiff_","ledgerKbFactId_","ledgerKbFacts_","ledgerKbFilesSave_","ledgerKbFind_","ledgerKbGroups_","ledgerKbLink_","ledgerKbLiveLinks_","ledgerKbLoad_","ledgerKbNear_","ledgerKbNorm_","ledgerKbOfferInner_","ledgerKbOffer_","ledgerKbOldFile_","ledgerKbPut_","ledgerKbRelink_","ledgerKbSave_","ledgerKbSeen_","ledgerKbSum_","ledgerKbView_","ledgerKeptEstimate_","ledgerKrw_","ledgerLabel_","ledgerLayerSetInner_","ledgerLoadForWrite_","ledgerLoad_","ledgerLogTo_","ledgerLookupTargets_","ledgerLookup_","ledgerMapRead_","ledgerMapWrite_","ledgerMomentKeys_","ledgerMutate_","ledgerNexBrief_","ledgerNexGate_","ledgerNexOff_","ledgerNexSetBasis_","ledgerNexSkip_","ledgerNexTurnCount_","ledgerNormCmp_","ledgerNorm_","ledgerObjAddrKey_","ledgerObjDrop_","ledgerObjEnumTrim_","ledgerObjEvWant_","ledgerObjHouseGuess_","ledgerObjKind_","ledgerObjList_","ledgerObjOut_","ledgerObjScan_","ledgerObjSell_","ledgerObjSet_","ledgerObjState_","ledgerObjSyncInner_","ledgerObjSync_","ledgerObjText_","ledgerOrphanTrash_","ledgerOvFromHypInner_","ledgerOvLabel_","ledgerOvOwned_","ledgerOverlayState_","ledgerPathSort_","ledgerPathTax_","ledgerPathToTarget_","ledgerPubKey_","ledgerPubPut_","ledgerPubRows_","ledgerPubSlim_","ledgerQAutoTurn_","ledgerQBack_","ledgerQGroup_","ledgerQOpenState_","ledgerQPath_","ledgerQRead_","ledgerQTurnOf_","ledgerQWrite0_","ledgerQWrite_","ledgerQuestions_","ledgerRefResolver_","ledgerReportCheck_","ledgerReviewNotes_","ledgerRowOut_","ledgerRows_","ledgerSame_","ledgerSetInner_","ledgerSetPrep_","ledgerSet_","ledgerShiftKeys_","ledgerSpotFind_","ledgerSpotItems_","ledgerSpots_","ledgerSummary_","ledgerTargetPath_","ledgerTaxCode_","ledgerTaxesSet_","ledgerTaxes_","ledgerToolCard_","ledgerToolFile_","ledgerToolLogPut_","ledgerToolLogRead_","ledgerToolRun_","ledgerUndo_","ledgerValueText_","ledgerView_"],
  nex: ["buildContextSystemPrompt","callClaude","caseProcAiAdjSpot_","caseProcAiArr_","caseProcAiAttachSave_","caseProcAiAxis_","caseProcAiBgPrinciples_","caseProcAiCacheMark_","caseProcAiCall_","caseProcAiCheckBasis_","caseProcAiCtxKey_","caseProcAiCtxLoad_","caseProcAiCtxSave_","caseProcAiCut_","caseProcAiDocFind_","caseProcAiDocKind_","caseProcAiExec_","caseProcAiFactMap_","caseProcAiFactTool_","caseProcAiFilled_","caseProcAiFindFile_","caseProcAiGapRefind_","caseProcAiHasWhole_","caseProcAiIsRefHead_","caseProcAiLawText_","caseProcAiLaw_","caseProcAiLiveExec_","caseProcAiLiveTools_","caseProcAiLogGaps_","caseProcAiMaskMsgs_","caseProcAiMask_","caseProcAiNexAskItems_","caseProcAiNexBase_","caseProcAiNorm_","caseProcAiOpts_","caseProcAiOwnerRows_","caseProcAiReadJson_","caseProcAiRouteTable_","caseProcAiRoute_","caseProcAiSlimItems_","caseProcAiStoredText_","caseProcAiSubJudge_","caseProcAiSumCase_","caseProcAiSumItems_","caseProcAiSumLines_","caseProcAiSummarize_","caseProcAiText_","caseProcAiTopic_","caseProcAiTrimN_","caseProcAiTrimObj_","caseProcAiValKey_","caseProcAiValueForms_","caseProcAiVarSpots_","caseProcAiWeeklyFrom_","caseProcAiWeekly_","caseProcAiYmd_","nxCaseCalcToolSave_","nxCaseChatGuide_","nxCaseChatToolNames_","nxCaseChatToolRun_","nxCaseChatTools_","nxCaseReportParts_","nxCaseReportTarget_","nxCaseSaveFolder_","nxOutProgRun_"]
};
var LAZY_ENGINE_NAMES_ = ["BUILDING_ADJUSTMENT_TABLE","BUILDING_STRUCTURE_TABLE","BUILDING_USE_TABLE","CALC_TAX_FUNC_NAMES","NX_RATE_TABLES_","__NX_REF_HISTORY_ON","allocateInheritanceTaxByHeirJS","calculateAcquisitionAllocationJS","calculateAcquisitionTaxJS","calculateAdjustedShareCountJS","calculateBuildingStandardPriceByDateJS","calculateBuildingStandardPriceJS","calculateBuildingStandardPriceMultiJS","calculateBurdenedGiftTransferJS","calculateBusinessOpportunityGiftTaxJS","calculateBusinessSuccessionDeferralAmountJS","calculateBusinessSuccessionDeferralClawbackJS","calculateBusinessTransferCarryoverJS","calculateCapitalIncreaseGiftTaxJS","calculateCapitalReductionGiftTaxJS","calculateCharityDonationTaxExclusionJS","calculateClawbackInterestJS","calculateCoInheritedRightPriorityJS","calculateCohabitationMergerExclusionJS","calculateControllingShareholderStockJS","calculateConvertibleBondGiftTaxJS","calculateCulturalHeritageHouseExclusionJS","calculateCulturalHeritageTaxDeferralJS","calculateDebtForgivenessGiftTaxJS","calculateDeemedInheritancePropertyJS","calculateDerivativeTransferTaxJS","calculateDisabledPersonTrustExclusionJS","calculateDividendDifferenceJS","calculateDonorDirectTransferDeemedJS","calculateEmigratedFarmHouseExclusionJS","calculateExcessDividendGiftTaxJS","calculateExitTaxJS","calculateFarmlandGiftTaxReductionJS","calculateFarmlandRepurchaseRefundJS","calculateFilingPenaltyReductionJS","calculateForcedShareReturnJS","calculateFreePropertyUseGiftTaxJS","calculateGiftReturnJS","calculateGiftSpecialProvisionOverlapJS","calculateGiftTaxJS","calculateGoodwillValueJS","calculateGroundRightValueJS","calculateHoldingCompanyContributionDeferralJS","calculateHoldingResidencyExceptionJS","calculateHouseValueJS","calculateInKindContributionGiftTaxJS","calculateIndustrialComplexRelocationLotRateJS","calculateInheritanceRedivisionGiftJS","calculateInheritanceSpecialCorrectionJS","calculateInheritanceTaxJS","calculateInheritedHouseExclusionJS","calculateInheritedHouseUndividedRegistrationClawbackJS","calculateInheritedPresaleRightExclusionJS","calculateInheritedUnionRightExclusionJS","calculateInstallmentPaymentScheduleJS","calculateInstallmentSplitPaymentLimitJS","calculateInsuranceProceedsGiftTaxJS","calculateInterestFreeLoanGiftAmountJS","calculateLandValueJS","calculateListedStockValueJS","calculateLongTermMortgageHouseExclusionJS","calculateLongTermRentalHouseReductionJS","calculateLowPriceTransferGiftAmountJS","calculateMarriageMergerExclusionJS","calculateMemberRightValueJS","calculateMergerBenefitGiftTaxJS","calculateMiningRightValueJS","calculateMortgagedOrLeasedPropertyValueJS","calculateMuseumRelocationInstallmentJS","calculateMutualGrowthLeaseExclusionJS","calculateNationalForestLandReductionJS","calculateNewHouseAcquisitionReductionJS","calculateNomineeTrustGiftTaxJS","calculateNonBusinessLandJS","calculateNontaxableGiftPropertyJS","calculateNontaxableInheritancePropertyJS","calculateOpportunitySegmentProfitJS","calculateOrgChangeGiftTaxJS","calculateOtherTangiblePropertyValueJS","calculateOverseasAssetTransferTaxJS","calculateOverseasAssetTransferTaxMultiJS","calculatePatentRightValueJS","calculatePeriodicPaymentRightValueJS","calculatePopulationDeclineAreaHouseExclusionJS","calculatePre1990AcquisitionStandardPriceJS","calculatePreIpoStockValueJS","calculatePreNoticeStandardPriceJS","calculatePresaleRightOneHouseExclusionJS","calculateProjectReitContributionDeferralJS","calculatePropertyAcquisitionFundsGiftTaxJS","calculatePropertyInKindPaymentEligibilityJS","calculatePropertyInKindStockReceiptValueJS","calculatePropertyTaxJS","calculatePropertyUseServiceGiftTaxJS","calculatePropertyValueIncreaseGiftTaxJS","calculateProportionalAllocationJS","calculatePublicInterestOrgPenaltyJS","calculatePublicRentalHousingLandReductionJS","calculateReconstructionRightsOneHouseExclusionJS","calculateRegistrationLicenseTaxJS","calculateRelatedPartyTransactionGiftTaxJS","calculateRentalConversionValueJS","calculateRentalHousingResidenceClawbackJS","calculateRentalHousingResidenceExclusionJS","calculateReplacementHouseExclusionJS","calculateRestructuringPropertyReductionJS","calculateReturnFarmHouseClawbackJS","calculateReturnFarmHouseExclusionJS","calculateRuralHouseOneHouseExclusionJS","calculateShareSwapGainRecognitionJS","calculateSpecialRateGiftTaxClawbackJS","calculateSpecialRateGiftTaxJS","calculateSpecificCorporationGiftTaxJS","calculateSpousePropertyTransferGiftTaxJS","calculateStockListingGiftTaxJS","calculateStockTransferTaxJS","calculateStockTransferTaxWithCarryoverJS","calculateSuccessionDeductionClawbackJS","calculateTaxExclusionPeriodJS","calculateTemporaryTwoHouseExclusionJS","calculateTransferRelatedPartyPriceAdjustmentJS","calculateTransferTaxMultiJS","calculateTransferTaxSingleJS","calculateTransferTaxWithCarryoverJS","calculateTrustBenefitValueJS","calculateTrustIncomeGiftTaxJS","calculateUnlistedStockValueJS","calculateUnsoldHouseAcquisitionReductionJS","calculateUnsoldHouseOneHouseExclusionJS","calculateVirtualAssetValueJS","checkCorrectionClaimEligibilityJS","checkFairMarketValueRecognitionJS","checkMajorShareholderJS","expandReplotmentIncreaseJS","explainConditionalRightValuationFactorsJS","inheritanceAssetSplitJS","judgeTaxReliefJS","judgeTaxReliefKindsJS","listBuildingPriceTablesByYearJS","lookupLandGradeValueJS","lt95FillYearUsedJS","nxRefundRateAt_","nxShiftTaxDeadline_","prelimDeadlineJS","resolveCalcTaxFunctions","stockPrelimDeadlineJS","transferFilingKindJS","ydkHouseCategoryJS"];
// ── ③ 밤 점검·이음매 점검표 대리 368개 ──
function commSeamHealth_() { return lazyCall_("night", "commSeamHealth_", this, arguments); }
function commSeamList_() { return lazyCall_("night", "commSeamList_", this, arguments); }
function dg_add_() { return lazyCall_("night", "dg_add_", this, arguments); }
function dg_alertOn_() { return lazyCall_("night", "dg_alertOn_", this, arguments); }
function dg_alertOpen_() { return lazyCall_("night", "dg_alertOpen_", this, arguments); }
function dg_alertRound_() { return lazyCall_("night", "dg_alertRound_", this, arguments); }
function dg_alertSend_() { return lazyCall_("night", "dg_alertSend_", this, arguments); }
function dg_alertsSet_() { return lazyCall_("night", "dg_alertsSet_", this, arguments); }
function dg_alerts_() { return lazyCall_("night", "dg_alerts_", this, arguments); }
function dg_answer_() { return lazyCall_("night", "dg_answer_", this, arguments); }
function dg_badSet_() { return lazyCall_("night", "dg_badSet_", this, arguments); }
function dg_beat_() { return lazyCall_("night", "dg_beat_", this, arguments); }
function dg_book_() { return lazyCall_("night", "dg_book_", this, arguments); }
function dg_cell_() { return lazyCall_("night", "dg_cell_", this, arguments); }
function dg_ctx_() { return lazyCall_("night", "dg_ctx_", this, arguments); }
function dg_deploy_() { return lazyCall_("night", "dg_deploy_", this, arguments); }
function dg_dir_() { return lazyCall_("night", "dg_dir_", this, arguments); }
function dg_errs_() { return lazyCall_("night", "dg_errs_", this, arguments); }
function dg_file_() { return lazyCall_("night", "dg_file_", this, arguments); }
function dg_fmt_() { return lazyCall_("night", "dg_fmt_", this, arguments); }
function dg_free_() { return lazyCall_("night", "dg_free_", this, arguments); }
function dg_inCase_() { return lazyCall_("night", "dg_inCase_", this, arguments); }
function dg_items_() { return lazyCall_("night", "dg_items_", this, arguments); }
function dg_judge_() { return lazyCall_("night", "dg_judge_", this, arguments); }
function dg_known_() { return lazyCall_("night", "dg_known_", this, arguments); }
function dg_lim_() { return lazyCall_("night", "dg_lim_", this, arguments); }
function dg_list_() { return lazyCall_("night", "dg_list_", this, arguments); }
function dg_logDone_() { return lazyCall_("night", "dg_logDone_", this, arguments); }
function dg_mail_() { return lazyCall_("night", "dg_mail_", this, arguments); }
function dg_mark_() { return lazyCall_("night", "dg_mark_", this, arguments); }
function dg_ms_() { return lazyCall_("night", "dg_ms_", this, arguments); }
function dg_newRound_() { return lazyCall_("night", "dg_newRound_", this, arguments); }
function dg_night_() { return lazyCall_("night", "dg_night_", this, arguments); }
function dg_no_() { return lazyCall_("night", "dg_no_", this, arguments); }
function dg_notes_() { return lazyCall_("night", "dg_notes_", this, arguments); }
function dg_num_() { return lazyCall_("night", "dg_num_", this, arguments); }
function dg_off_() { return lazyCall_("night", "dg_off_", this, arguments); }
function dg_open_() { return lazyCall_("night", "dg_open_", this, arguments); }
function dg_pcs_() { return lazyCall_("night", "dg_pcs_", this, arguments); }
function dg_pick_() { return lazyCall_("night", "dg_pick_", this, arguments); }
function dg_props_() { return lazyCall_("night", "dg_props_", this, arguments); }
function dg_put_() { return lazyCall_("night", "dg_put_", this, arguments); }
function dg_put_web_() { return lazyCall_("night", "dg_put_web_", this, arguments); }
function dg_read_() { return lazyCall_("night", "dg_read_", this, arguments); }
function dg_remind_() { return lazyCall_("night", "dg_remind_", this, arguments); }
function dg_reports_() { return lazyCall_("night", "dg_reports_", this, arguments); }
function dg_roundRow_() { return lazyCall_("night", "dg_roundRow_", this, arguments); }
function dg_run_() { return lazyCall_("night", "dg_run_", this, arguments); }
function dg_safe_() { return lazyCall_("night", "dg_safe_", this, arguments); }
function dg_savedGone_() { return lazyCall_("night", "dg_savedGone_", this, arguments); }
function dg_saved_() { return lazyCall_("night", "dg_saved_", this, arguments); }
function dg_serve_() { return lazyCall_("night", "dg_serve_", this, arguments); }
function dg_stateSet_() { return lazyCall_("night", "dg_stateSet_", this, arguments); }
function dg_state_() { return lazyCall_("night", "dg_state_", this, arguments); }
function dg_status_() { return lazyCall_("night", "dg_status_", this, arguments); }
function dg_syncDue_() { return lazyCall_("night", "dg_syncDue_", this, arguments); }
function dg_sync_() { return lazyCall_("night", "dg_sync_", this, arguments); }
function dg_tail_() { return lazyCall_("night", "dg_tail_", this, arguments); }
function dg_techName_() { return lazyCall_("night", "dg_techName_", this, arguments); }
function dg_techRes_() { return lazyCall_("night", "dg_techRes_", this, arguments); }
function dg_tech_() { return lazyCall_("night", "dg_tech_", this, arguments); }
function dg_test_() { return lazyCall_("night", "dg_test_", this, arguments); }
function dg_up_() { return lazyCall_("night", "dg_up_", this, arguments); }
function dg_web_() { return lazyCall_("night", "dg_web_", this, arguments); }
function dg_write_() { return lazyCall_("night", "dg_write_", this, arguments); }
function dg_ymd_() { return lazyCall_("night", "dg_ymd_", this, arguments); }
function envAdmrulList_() { return lazyCall_("night", "envAdmrulList_", this, arguments); }
function envCalendar_() { return lazyCall_("night", "envCalendar_", this, arguments); }
function envCfTry_() { return lazyCall_("night", "envCfTry_", this, arguments); }
function envDbJson_() { return lazyCall_("night", "envDbJson_", this, arguments); }
function envDiffArticles_() { return lazyCall_("night", "envDiffArticles_", this, arguments); }
function envDue_() { return lazyCall_("night", "envDue_", this, arguments); }
function envEnsureTrigger_() { return lazyCall_("night", "envEnsureTrigger_", this, arguments); }
function envFetch_() { return lazyCall_("night", "envFetch_", this, arguments); }
function envFlagged_() { return lazyCall_("night", "envFlagged_", this, arguments); }
function envFolder_() { return lazyCall_("night", "envFolder_", this, arguments); }
function envHash_() { return lazyCall_("night", "envHash_", this, arguments); }
function envImpactedFns_() { return lazyCall_("night", "envImpactedFns_", this, arguments); }
function envKeyForget_() { return lazyCall_("night", "envKeyForget_", this, arguments); }
function envKeyLastOk_() { return lazyCall_("night", "envKeyLastOk_", this, arguments); }
function envKeyNightly_() { return lazyCall_("night", "envKeyNightly_", this, arguments); }
function envKeyRecheck_() { return lazyCall_("night", "envKeyRecheck_", this, arguments); }
function envKeySet_() { return lazyCall_("night", "envKeySet_", this, arguments); }
function envKeyStatus_() { return lazyCall_("night", "envKeyStatus_", this, arguments); }
function envKeyTell_() { return lazyCall_("night", "envKeyTell_", this, arguments); }
function envLawArticleHashes_() { return lazyCall_("night", "envLawArticleHashes_", this, arguments); }
function envLawDbDir_() { return lazyCall_("night", "envLawDbDir_", this, arguments); }
function envLawGaps_() { return lazyCall_("night", "envLawGaps_", this, arguments); }
function envLawVersions_() { return lazyCall_("night", "envLawVersions_", this, arguments); }
function envMoreSoon_() { return lazyCall_("night", "envMoreSoon_", this, arguments); }
function envNewsMoleg_() { return lazyCall_("night", "envNewsMoleg_", this, arguments); }
function envNewsNts_() { return lazyCall_("night", "envNewsNts_", this, arguments); }
function envNewsRss_() { return lazyCall_("night", "envNewsRss_", this, arguments); }
function envNewsTxt_() { return lazyCall_("night", "envNewsTxt_", this, arguments); }
function envOutageMark_() { return lazyCall_("night", "envOutageMark_", this, arguments); }
function envPrecRetry_() { return lazyCall_("night", "envPrecRetry_", this, arguments); }
function envReadJson_() { return lazyCall_("night", "envReadJson_", this, arguments); }
function envRecent_() { return lazyCall_("night", "envRecent_", this, arguments); }
function envScrubKeys_() { return lazyCall_("night", "envScrubKeys_", this, arguments); }
function envSmsBalanceRecord_() { return lazyCall_("night", "envSmsBalanceRecord_", this, arguments); }
function envSmsBalanceTell_() { return lazyCall_("night", "envSmsBalanceTell_", this, arguments); }
function envSmsBalanceView_() { return lazyCall_("night", "envSmsBalanceView_", this, arguments); }
function envSolapiBalance_() { return lazyCall_("night", "envSolapiBalance_", this, arguments); }
function envStripHtml_() { return lazyCall_("night", "envStripHtml_", this, arguments); }
function envTechCheck_() { return lazyCall_("night", "envTechCheck_", this, arguments); }
function envToday_() { return lazyCall_("night", "envToday_", this, arguments); }
function envWatchForReport_() { return lazyCall_("night", "envWatchForReport_", this, arguments); }
function envWatchForms_() { return lazyCall_("night", "envWatchForms_", this, arguments); }
function envWatchLast_() { return lazyCall_("night", "envWatchLast_", this, arguments); }
function envWatchLaws_() { return lazyCall_("night", "envWatchLaws_", this, arguments); }
function envWatchList_() { return lazyCall_("night", "envWatchList_", this, arguments); }
function envWatchNews_() { return lazyCall_("night", "envWatchNews_", this, arguments); }
function envWatchPrecedents_() { return lazyCall_("night", "envWatchPrecedents_", this, arguments); }
function envWatchRefs_() { return lazyCall_("night", "envWatchRefs_", this, arguments); }
function envWriteJson_() { return lazyCall_("night", "envWriteJson_", this, arguments); }
function envYmdAgo_() { return lazyCall_("night", "envYmdAgo_", this, arguments); }
function jt_ask_() { return lazyCall_("night", "jt_ask_", this, arguments); }
function jt_bad_() { return lazyCall_("night", "jt_bad_", this, arguments); }
function jt_corpus_() { return lazyCall_("night", "jt_corpus_", this, arguments); }
function jt_dates_() { return lazyCall_("night", "jt_dates_", this, arguments); }
function jt_flat_() { return lazyCall_("night", "jt_flat_", this, arguments); }
function jt_gemLaw_() { return lazyCall_("night", "jt_gemLaw_", this, arguments); }
function jt_gem_() { return lazyCall_("night", "jt_gem_", this, arguments); }
function jt_line2_() { return lazyCall_("night", "jt_line2_", this, arguments); }
function jt_line_() { return lazyCall_("night", "jt_line_", this, arguments); }
function jt_loose_() { return lazyCall_("night", "jt_loose_", this, arguments); }
function jt_model_() { return lazyCall_("night", "jt_model_", this, arguments); }
function jt_nums_() { return lazyCall_("night", "jt_nums_", this, arguments); }
function jt_on_() { return lazyCall_("night", "jt_on_", this, arguments); }
function jt_report_() { return lazyCall_("night", "jt_report_", this, arguments); }
function jt_run_() { return lazyCall_("night", "jt_run_", this, arguments); }
function jt_slip_() { return lazyCall_("night", "jt_slip_", this, arguments); }
function jt_tool_() { return lazyCall_("night", "jt_tool_", this, arguments); }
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
function knhDeadlineDates_() { return lazyCall_("night", "knhDeadlineDates_", this, arguments); }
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
function nxCmpAct_() { return lazyCall_("night", "nxCmpAct_", this, arguments); }
function nxCmpAns_() { return lazyCall_("night", "nxCmpAns_", this, arguments); }
function nxCmpCount_() { return lazyCall_("night", "nxCmpCount_", this, arguments); }
function nxCmpFetch_() { return lazyCall_("night", "nxCmpFetch_", this, arguments); }
function nxCmpFolder_() { return lazyCall_("night", "nxCmpFolder_", this, arguments); }
function nxCmpHttp_() { return lazyCall_("night", "nxCmpHttp_", this, arguments); }
function nxCmpItem_() { return lazyCall_("night", "nxCmpItem_", this, arguments); }
function nxCmpJTool_() { return lazyCall_("night", "nxCmpJTool_", this, arguments); }
function nxCmpKeep_() { return lazyCall_("night", "nxCmpKeep_", this, arguments); }
function nxCmpLoad_() { return lazyCall_("night", "nxCmpLoad_", this, arguments); }
function nxCmpMax_() { return lazyCall_("night", "nxCmpMax_", this, arguments); }
function nxCmpMemo_() { return lazyCall_("night", "nxCmpMemo_", this, arguments); }
function nxCmpName_() { return lazyCall_("night", "nxCmpName_", this, arguments); }
function nxCmpNum_() { return lazyCall_("night", "nxCmpNum_", this, arguments); }
function nxCmpOne_() { return lazyCall_("night", "nxCmpOne_", this, arguments); }
function nxCmpPay_() { return lazyCall_("night", "nxCmpPay_", this, arguments); }
function nxCmpPrint_() { return lazyCall_("night", "nxCmpPrint_", this, arguments); }
function nxCmpQRound_() { return lazyCall_("night", "nxCmpQRound_", this, arguments); }
function nxCmpQTool_() { return lazyCall_("night", "nxCmpQTool_", this, arguments); }
function nxCmpRead_() { return lazyCall_("night", "nxCmpRead_", this, arguments); }
function nxCmpReady_() { return lazyCall_("night", "nxCmpReady_", this, arguments); }
function nxCmpRun_() { return lazyCall_("night", "nxCmpRun_", this, arguments); }
function nxCmpSend_() { return lazyCall_("night", "nxCmpSend_", this, arguments); }
function nxCmpSkip_() { return lazyCall_("night", "nxCmpSkip_", this, arguments); }
function nxCmpSnap_() { return lazyCall_("night", "nxCmpSnap_", this, arguments); }
function nxCmpState_() { return lazyCall_("night", "nxCmpState_", this, arguments); }
function nxCmpStep_() { return lazyCall_("night", "nxCmpStep_", this, arguments); }
function nxCmpSum_() { return lazyCall_("night", "nxCmpSum_", this, arguments); }
function nxCmpTake_() { return lazyCall_("night", "nxCmpTake_", this, arguments); }
function nxCmpTeamRound_() { return lazyCall_("night", "nxCmpTeamRound_", this, arguments); }
function nxCmpTool_() { return lazyCall_("night", "nxCmpTool_", this, arguments); }
function nxCmpUsed_() { return lazyCall_("night", "nxCmpUsed_", this, arguments); }
function nxCmpUses_() { return lazyCall_("night", "nxCmpUses_", this, arguments); }
function nxCmpWas_() { return lazyCall_("night", "nxCmpWas_", this, arguments); }
function nxCmpWrite_() { return lazyCall_("night", "nxCmpWrite_", this, arguments); }
function runEnvWatchMoreBody_() { return lazyCall_("night", "runEnvWatchMoreBody_", this, arguments); }
function runEnvWatchNightlyBody_() { return lazyCall_("night", "runEnvWatchNightlyBody_", this, arguments); }
function runEnvWatch_() { return lazyCall_("night", "runEnvWatch_", this, arguments); }
function runSysAuditAiNightlyBody_() { return lazyCall_("night", "runSysAuditAiNightlyBody_", this, arguments); }
function runSysAuditAiRetryBody_() { return lazyCall_("night", "runSysAuditAiRetryBody_", this, arguments); }
function si_beforeShip_() { return lazyCall_("night", "si_beforeShip_", this, arguments); }
function si_book_() { return lazyCall_("night", "si_book_", this, arguments); }
function si_briefLine_() { return lazyCall_("night", "si_briefLine_", this, arguments); }
function si_cands_() { return lazyCall_("night", "si_cands_", this, arguments); }
function si_closedBy_() { return lazyCall_("night", "si_closedBy_", this, arguments); }
function si_cycleForNight_() { return lazyCall_("night", "si_cycleForNight_", this, arguments); }
function si_cycleOf_() { return lazyCall_("night", "si_cycleOf_", this, arguments); }
function si_cycleSet_() { return lazyCall_("night", "si_cycleSet_", this, arguments); }
function si_cycleToFile_() { return lazyCall_("night", "si_cycleToFile_", this, arguments); }
function si_cycle_() { return lazyCall_("night", "si_cycle_", this, arguments); }
function si_days_() { return lazyCall_("night", "si_days_", this, arguments); }
function si_effectWhy_() { return lazyCall_("night", "si_effectWhy_", this, arguments); }
function si_get_() { return lazyCall_("night", "si_get_", this, arguments); }
function si_group_() { return lazyCall_("night", "si_group_", this, arguments); }
function si_isOut_() { return lazyCall_("night", "si_isOut_", this, arguments); }
function si_manual_() { return lazyCall_("night", "si_manual_", this, arguments); }
function si_markIds_() { return lazyCall_("night", "si_markIds_", this, arguments); }
function si_markShipped_() { return lazyCall_("night", "si_markShipped_", this, arguments); }
function si_measured_() { return lazyCall_("night", "si_measured_", this, arguments); }
function si_nextId_() { return lazyCall_("night", "si_nextId_", this, arguments); }
function si_night_() { return lazyCall_("night", "si_night_", this, arguments); }
function si_norm_() { return lazyCall_("night", "si_norm_", this, arguments); }
function si_num_() { return lazyCall_("night", "si_num_", this, arguments); }
function si_owners_() { return lazyCall_("night", "si_owners_", this, arguments); }
function si_proved_() { return lazyCall_("night", "si_proved_", this, arguments); }
function si_read_() { return lazyCall_("night", "si_read_", this, arguments); }
function si_seedRows_() { return lazyCall_("night", "si_seedRows_", this, arguments); }
function si_set_() { return lazyCall_("night", "si_set_", this, arguments); }
function si_shipWhy_() { return lazyCall_("night", "si_shipWhy_", this, arguments); }
function si_skipMap_() { return lazyCall_("night", "si_skipMap_", this, arguments); }
function si_summarize_() { return lazyCall_("night", "si_summarize_", this, arguments); }
function si_summary_() { return lazyCall_("night", "si_summary_", this, arguments); }
function si_sync_() { return lazyCall_("night", "si_sync_", this, arguments); }
function si_teamId_() { return lazyCall_("night", "si_teamId_", this, arguments); }
function si_team_() { return lazyCall_("night", "si_team_", this, arguments); }
function si_today_() { return lazyCall_("night", "si_today_", this, arguments); }
function si_urgentTg_() { return lazyCall_("night", "si_urgentTg_", this, arguments); }
function si_who_() { return lazyCall_("night", "si_who_", this, arguments); }
function si_work_() { return lazyCall_("night", "si_work_", this, arguments); }
function si_writeTop_() { return lazyCall_("night", "si_writeTop_", this, arguments); }
function si_write_() { return lazyCall_("night", "si_write_", this, arguments); }
function sv_autoOk_() { return lazyCall_("night", "sv_autoOk_", this, arguments); }
function sv_beats_() { return lazyCall_("night", "sv_beats_", this, arguments); }
function sv_briefLine_() { return lazyCall_("night", "sv_briefLine_", this, arguments); }
function sv_bundle_() { return lazyCall_("night", "sv_bundle_", this, arguments); }
function sv_byHand_() { return lazyCall_("night", "sv_byHand_", this, arguments); }
function sv_cands_() { return lazyCall_("night", "sv_cands_", this, arguments); }
function sv_card_() { return lazyCall_("night", "sv_card_", this, arguments); }
function sv_care_() { return lazyCall_("night", "sv_care_", this, arguments); }
function sv_days_() { return lazyCall_("night", "sv_days_", this, arguments); }
function sv_decide_() { return lazyCall_("night", "sv_decide_", this, arguments); }
function sv_decisions_() { return lazyCall_("night", "sv_decisions_", this, arguments); }
function sv_file_() { return lazyCall_("night", "sv_file_", this, arguments); }
function sv_itemText_() { return lazyCall_("night", "sv_itemText_", this, arguments); }
function sv_loop_() { return lazyCall_("night", "sv_loop_", this, arguments); }
function sv_now_() { return lazyCall_("night", "sv_now_", this, arguments); }
function sv_perf_() { return lazyCall_("night", "sv_perf_", this, arguments); }
function sv_ranAt_() { return lazyCall_("night", "sv_ranAt_", this, arguments); }
function sv_readJson_() { return lazyCall_("night", "sv_readJson_", this, arguments); }
function sv_sentMap_() { return lazyCall_("night", "sv_sentMap_", this, arguments); }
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
// ── ④ 서류 읽기 대리 205개 ──
function ctCompare_() { return lazyCall_("docread", "ctCompare_", this, arguments); }
function ctDates_() { return lazyCall_("docread", "ctDates_", this, arguments); }
function ctKorAmt_() { return lazyCall_("docread", "ctKorAmt_", this, arguments); }
function ctMoneyAfterAny_() { return lazyCall_("docread", "ctMoneyAfterAny_", this, arguments); }
function ctMoneyAfter_() { return lazyCall_("docread", "ctMoneyAfter_", this, arguments); }
function ctMoneyList_() { return lazyCall_("docread", "ctMoneyList_", this, arguments); }
function ctNum_() { return lazyCall_("docread", "ctNum_", this, arguments); }
function ctParseBroker_() { return lazyCall_("docread", "ctParseBroker_", this, arguments); }
function ctParseContract_() { return lazyCall_("docread", "ctParseContract_", this, arguments); }
function ctParseDealReport_() { return lazyCall_("docread", "ctParseDealReport_", this, arguments); }
function ctSplit_() { return lazyCall_("docread", "ctSplit_", this, arguments); }
function ctUniqueSubset_() { return lazyCall_("docread", "ctUniqueSubset_", this, arguments); }
function ctYmd_() { return lazyCall_("docread", "ctYmd_", this, arguments); }
function docAcctHistoryMd_() { return lazyCall_("docread", "docAcctHistoryMd_", this, arguments); }
function docAcctHistoryParse_() { return lazyCall_("docread", "docAcctHistoryParse_", this, arguments); }
function docAmendReturnParse_() { return lazyCall_("docread", "docAmendReturnParse_", this, arguments); }
function docAmtList_() { return lazyCall_("docread", "docAmtList_", this, arguments); }
function docAppealDocParse_() { return lazyCall_("docread", "docAppealDocParse_", this, arguments); }
function docApprCompCases_() { return lazyCall_("docread", "docApprCompCases_", this, arguments); }
function docAppraisalParse_() { return lazyCall_("docread", "docAppraisalParse_", this, arguments); }
function docBankChainRows_() { return lazyCall_("docread", "docBankChainRows_", this, arguments); }
function docBankDateFix_() { return lazyCall_("docread", "docBankDateFix_", this, arguments); }
function docBankSlipParse_() { return lazyCall_("docread", "docBankSlipParse_", this, arguments); }
function docBankStmtAppRows_() { return lazyCall_("docread", "docBankStmtAppRows_", this, arguments); }
function docBankStmtCheck_() { return lazyCall_("docread", "docBankStmtCheck_", this, arguments); }
function docBankStmtDelimRows_() { return lazyCall_("docread", "docBankStmtDelimRows_", this, arguments); }
function docBankStmtKindAmtRows_() { return lazyCall_("docread", "docBankStmtKindAmtRows_", this, arguments); }
function docBankStmtNum_() { return lazyCall_("docread", "docBankStmtNum_", this, arguments); }
function docBankStmtParse_() { return lazyCall_("docread", "docBankStmtParse_", this, arguments); }
function docBankStmtRow_() { return lazyCall_("docread", "docBankStmtRow_", this, arguments); }
function docBankStmtSplit_() { return lazyCall_("docread", "docBankStmtSplit_", this, arguments); }
function docBankStmtTableRows_() { return lazyCall_("docread", "docBankStmtTableRows_", this, arguments); }
function docBldStdCalcParse_() { return lazyCall_("docread", "docBldStdCalcParse_", this, arguments); }
function docBundleCuts_() { return lazyCall_("docread", "docBundleCuts_", this, arguments); }
function docBundleSplit_() { return lazyCall_("docread", "docBundleSplit_", this, arguments); }
function docBundleTitleFam_() { return lazyCall_("docread", "docBundleTitleFam_", this, arguments); }
function docCremationFeeParse_() { return lazyCall_("docread", "docCremationFeeParse_", this, arguments); }
function docDateIso_() { return lazyCall_("docread", "docDateIso_", this, arguments); }
function docDealCompareMd_() { return lazyCall_("docread", "docDealCompareMd_", this, arguments); }
function docDealDetect_() { return lazyCall_("docread", "docDealDetect_", this, arguments); }
function docDealMd_() { return lazyCall_("docread", "docDealMd_", this, arguments); }
function docDealParseOne_() { return lazyCall_("docread", "docDealParseOne_", this, arguments); }
function docDealParseText_() { return lazyCall_("docread", "docDealParseText_", this, arguments); }
function docDealStrong_() { return lazyCall_("docread", "docDealStrong_", this, arguments); }
function docDepositSlipParse_() { return lazyCall_("docread", "docDepositSlipParse_", this, arguments); }
function docDetectType_() { return lazyCall_("docread", "docDetectType_", this, arguments); }
function docEstimateParse_() { return lazyCall_("docread", "docEstimateParse_", this, arguments); }
function docExpropCertParse_() { return lazyCall_("docread", "docExpropCertParse_", this, arguments); }
function docFiledReturnKind_() { return lazyCall_("docread", "docFiledReturnKind_", this, arguments); }
function docFiledReturnToMarkdown_() { return lazyCall_("docread", "docFiledReturnToMarkdown_", this, arguments); }
function docFinAssocParse_() { return lazyCall_("docread", "docFinAssocParse_", this, arguments); }
function docFinStmtParse_() { return lazyCall_("docread", "docFinStmtParse_", this, arguments); }
function docFrColumnChains_() { return lazyCall_("docread", "docFrColumnChains_", this, arguments); }
function docFrGainChain_() { return lazyCall_("docread", "docFrGainChain_", this, arguments); }
function docFrLabelValues_() { return lazyCall_("docread", "docFrLabelValues_", this, arguments); }
function docFrProgressive_() { return lazyCall_("docread", "docFrProgressive_", this, arguments); }
function docFuneralBillDetail_() { return lazyCall_("docread", "docFuneralBillDetail_", this, arguments); }
function docFuneralListParse_() { return lazyCall_("docread", "docFuneralListParse_", this, arguments); }
function docFuneralPayStmt_() { return lazyCall_("docread", "docFuneralPayStmt_", this, arguments); }
function docFuneralSegAmt_() { return lazyCall_("docread", "docFuneralSegAmt_", this, arguments); }
function docFuneralSegRun_() { return lazyCall_("docread", "docFuneralSegRun_", this, arguments); }
function docFuneralSegments_() { return lazyCall_("docread", "docFuneralSegments_", this, arguments); }
function docFuneralSlipTotals_() { return lazyCall_("docread", "docFuneralSlipTotals_", this, arguments); }
function docFuneralStatementParse_() { return lazyCall_("docread", "docFuneralStatementParse_", this, arguments); }
function docGiftContractParse_() { return lazyCall_("docread", "docGiftContractParse_", this, arguments); }
function docGiftPropertyBlock_() { return lazyCall_("docread", "docGiftPropertyBlock_", this, arguments); }
function docHeirAgreeParse_() { return lazyCall_("docread", "docHeirAgreeParse_", this, arguments); }
function docImmigrationParse_() { return lazyCall_("docread", "docImmigrationParse_", this, arguments); }
function docInhDivShares_() { return lazyCall_("docread", "docInhDivShares_", this, arguments); }
function docInhDivisionParse_() { return lazyCall_("docread", "docInhDivisionParse_", this, arguments); }
function docInstallmentParse_() { return lazyCall_("docread", "docInstallmentParse_", this, arguments); }
function docInterestCalcParse_() { return lazyCall_("docread", "docInterestCalcParse_", this, arguments); }
function docInterviewParse_() { return lazyCall_("docread", "docInterviewParse_", this, arguments); }
function docIsChecklist_() { return lazyCall_("docread", "docIsChecklist_", this, arguments); }
function docIsReferenceText_() { return lazyCall_("docread", "docIsReferenceText_", this, arguments); }
function docItemRows_() { return lazyCall_("docread", "docItemRows_", this, arguments); }
function docKrAmount_() { return lazyCall_("docread", "docKrAmount_", this, arguments); }
function docKrMoney_() { return lazyCall_("docread", "docKrMoney_", this, arguments); }
function docKvTable_() { return lazyCall_("docread", "docKvTable_", this, arguments); }
function docLabelAmt_() { return lazyCall_("docread", "docLabelAmt_", this, arguments); }
function docLeaseHistParse_() { return lazyCall_("docread", "docLeaseHistParse_", this, arguments); }
function docLoanParse_() { return lazyCall_("docread", "docLoanParse_", this, arguments); }
function docMarriageParse_() { return lazyCall_("docread", "docMarriageParse_", this, arguments); }
function docMaterialListParse_() { return lazyCall_("docread", "docMaterialListParse_", this, arguments); }
function docMdTable_() { return lazyCall_("docread", "docMdTable_", this, arguments); }
function docMedBillMd_() { return lazyCall_("docread", "docMedBillMd_", this, arguments); }
function docNdDates_() { return lazyCall_("docread", "docNdDates_", this, arguments); }
function docNdWon_() { return lazyCall_("docread", "docNdWon_", this, arguments); }
function docNewKinds2Parse_() { return lazyCall_("docread", "docNewKinds2Parse_", this, arguments); }
function docNewKindsMd_() { return lazyCall_("docread", "docNewKindsMd_", this, arguments); }
function docNewKindsParse_() { return lazyCall_("docread", "docNewKindsParse_", this, arguments); }
function docNicheContractParse_() { return lazyCall_("docread", "docNicheContractParse_", this, arguments); }
function docNk2Head_() { return lazyCall_("docread", "docNk2Head_", this, arguments); }
function docNk2Warn_() { return lazyCall_("docread", "docNk2Warn_", this, arguments); }
function docNk2Won_() { return lazyCall_("docread", "docNk2Won_", this, arguments); }
function docNum_() { return lazyCall_("docread", "docNum_", this, arguments); }
function docOcrRetry_() { return lazyCall_("docread", "docOcrRetry_", this, arguments); }
function docOfficetelStdParse_() { return lazyCall_("docread", "docOfficetelStdParse_", this, arguments); }
function docOverseasParse_() { return lazyCall_("docread", "docOverseasParse_", this, arguments); }
function docOwnChangeParse_() { return lazyCall_("docread", "docOwnChangeParse_", this, arguments); }
function docParseBizReg_() { return lazyCall_("docread", "docParseBizReg_", this, arguments); }
function docParseCapturedText_() { return lazyCall_("docread", "docParseCapturedText_", this, arguments); }
function docParseFamily_() { return lazyCall_("docread", "docParseFamily_", this, arguments); }
function docParseFile_() { return lazyCall_("docread", "docParseFile_", this, arguments); }
function docParseFiledReturn_() { return lazyCall_("docread", "docParseFiledReturn_", this, arguments); }
function docParseImage_() { return lazyCall_("docread", "docParseImage_", this, arguments); }
function docParseLocalPayment_() { return lazyCall_("docread", "docParseLocalPayment_", this, arguments); }
function docParseMulti_() { return lazyCall_("docread", "docParseMulti_", this, arguments); }
function docParsePayment_() { return lazyCall_("docread", "docParsePayment_", this, arguments); }
function docParseReceipt_() { return lazyCall_("docread", "docParseReceipt_", this, arguments); }
function docParseText_() { return lazyCall_("docread", "docParseText_", this, arguments); }
function docPassbookParse_() { return lazyCall_("docread", "docPassbookParse_", this, arguments); }
function docPoaParse_() { return lazyCall_("docread", "docPoaParse_", this, arguments); }
function docPropQueryBldRows_() { return lazyCall_("docread", "docPropQueryBldRows_", this, arguments); }
function docPropQueryLandRows_() { return lazyCall_("docread", "docPropQueryLandRows_", this, arguments); }
function docPropQueryParse_() { return lazyCall_("docread", "docPropQueryParse_", this, arguments); }
function docRealPriceParse_() { return lazyCall_("docread", "docRealPriceParse_", this, arguments); }
function docRealPriceRows_() { return lazyCall_("docread", "docRealPriceRows_", this, arguments); }
function docReconParse_() { return lazyCall_("docread", "docReconParse_", this, arguments); }
function docRegDoneParse_() { return lazyCall_("docread", "docRegDoneParse_", this, arguments); }
function docRegFeeSlipParse_() { return lazyCall_("docread", "docRegFeeSlipParse_", this, arguments); }
function docRegressFile_() { return lazyCall_("docread", "docRegressFile_", this, arguments); }
function docRegressFingerprint_() { return lazyCall_("docread", "docRegressFingerprint_", this, arguments); }
function docRegressHash_() { return lazyCall_("docread", "docRegressHash_", this, arguments); }
function docRegressParseNow_() { return lazyCall_("docread", "docRegressParseNow_", this, arguments); }
function docRegressRunNightly_() { return lazyCall_("docread", "docRegressRunNightly_", this, arguments); }
function docRegressSetBaseline_() { return lazyCall_("docread", "docRegressSetBaseline_", this, arguments); }
function docRemitConfirmParse_() { return lazyCall_("docread", "docRemitConfirmParse_", this, arguments); }
function docRrnInfo_() { return lazyCall_("docread", "docRrnInfo_", this, arguments); }
function docSettlementParse_() { return lazyCall_("docread", "docSettlementParse_", this, arguments); }
function docSimpleReceiptParse_() { return lazyCall_("docread", "docSimpleReceiptParse_", this, arguments); }
function docStampParse_() { return lazyCall_("docread", "docStampParse_", this, arguments); }
function docTaxNoticeParse_() { return lazyCall_("docread", "docTaxNoticeParse_", this, arguments); }
function docToMarkdown_() { return lazyCall_("docread", "docToMarkdown_", this, arguments); }
function docTransferConfirmParse_() { return lazyCall_("docread", "docTransferConfirmParse_", this, arguments); }
function docTxRows_() { return lazyCall_("docread", "docTxRows_", this, arguments); }
function docWorkContractParse_() { return lazyCall_("docread", "docWorkContractParse_", this, arguments); }
function docWorkTitle_() { return lazyCall_("docread", "docWorkTitle_", this, arguments); }
function docYmdKr_() { return lazyCall_("docread", "docYmdKr_", this, arguments); }
function docYmd_() { return lazyCall_("docread", "docYmd_", this, arguments); }
function ihDate_() { return lazyCall_("docread", "ihDate_", this, arguments); }
function ihDetect_() { return lazyCall_("docread", "ihDetect_", this, arguments); }
function ihNum_() { return lazyCall_("docread", "ihNum_", this, arguments); }
function ihParseCar_() { return lazyCall_("docread", "ihParseCar_", this, arguments); }
function ihParseDeath_() { return lazyCall_("docread", "ihParseDeath_", this, arguments); }
function ihParseDebt_() { return lazyCall_("docread", "ihParseDebt_", this, arguments); }
function ihParseInsurance_() { return lazyCall_("docread", "ihParseInsurance_", this, arguments); }
function ihParseQuery_() { return lazyCall_("docread", "ihParseQuery_", this, arguments); }
function ihParseRetirePay_() { return lazyCall_("docread", "ihParseRetirePay_", this, arguments); }
function ihParse_() { return lazyCall_("docread", "ihParse_", this, arguments); }
function ihToMarkdown_() { return lazyCall_("docread", "ihToMarkdown_", this, arguments); }
function ihYmd_() { return lazyCall_("docread", "ihYmd_", this, arguments); }
function jmAddrComma_() { return lazyCall_("docread", "jmAddrComma_", this, arguments); }
function jmDateList_() { return lazyCall_("docread", "jmDateList_", this, arguments); }
function jmEdit_() { return lazyCall_("docread", "jmEdit_", this, arguments); }
function jmHistoryByRowNo_() { return lazyCall_("docread", "jmHistoryByRowNo_", this, arguments); }
function jmHistory_() { return lazyCall_("docread", "jmHistory_", this, arguments); }
function jmMembers_() { return lazyCall_("docread", "jmMembers_", this, arguments); }
function jmPages_() { return lazyCall_("docread", "jmPages_", this, arguments); }
function jmParse_() { return lazyCall_("docread", "jmParse_", this, arguments); }
function jmReasonOf_() { return lazyCall_("docread", "jmReasonOf_", this, arguments); }
function jmResidences_() { return lazyCall_("docread", "jmResidences_", this, arguments); }
function jmRowReason_() { return lazyCall_("docread", "jmRowReason_", this, arguments); }
function ldAfter_() { return lazyCall_("docread", "ldAfter_", this, arguments); }
function ldAreas_() { return lazyCall_("docread", "ldAreas_", this, arguments); }
function ldChanges_() { return lazyCall_("docread", "ldChanges_", this, arguments); }
function ldDates_() { return lazyCall_("docread", "ldDates_", this, arguments); }
function ldDetect_() { return lazyCall_("docread", "ldDetect_", this, arguments); }
function ldDongs_() { return lazyCall_("docread", "ldDongs_", this, arguments); }
function ldFinishBuilding_() { return lazyCall_("docread", "ldFinishBuilding_", this, arguments); }
function ldFloors_() { return lazyCall_("docread", "ldFloors_", this, arguments); }
function ldNum_() { return lazyCall_("docread", "ldNum_", this, arguments); }
function ldOwnerName_() { return lazyCall_("docread", "ldOwnerName_", this, arguments); }
function ldOwners_() { return lazyCall_("docread", "ldOwners_", this, arguments); }
function ldParseBuilding_() { return lazyCall_("docread", "ldParseBuilding_", this, arguments); }
function ldParseLand_() { return lazyCall_("docread", "ldParseLand_", this, arguments); }
function ldToMarkdown_() { return lazyCall_("docread", "ldToMarkdown_", this, arguments); }
function ldYmd_() { return lazyCall_("docread", "ldYmd_", this, arguments); }
function ovDateCtx_() { return lazyCall_("docread", "ovDateCtx_", this, arguments); }
function ovIsColHead_() { return lazyCall_("docread", "ovIsColHead_", this, arguments); }
function ovIsSignLine_() { return lazyCall_("docread", "ovIsSignLine_", this, arguments); }
function ovLabelVal_() { return lazyCall_("docread", "ovLabelVal_", this, arguments); }
function ovLblCls_() { return lazyCall_("docread", "ovLblCls_", this, arguments); }
function ovNum_() { return lazyCall_("docread", "ovNum_", this, arguments); }
function ovParseAppraisal_() { return lazyCall_("docread", "ovParseAppraisal_", this, arguments); }
function ovParseDeed_() { return lazyCall_("docread", "ovParseDeed_", this, arguments); }
function ovParseInvoice_() { return lazyCall_("docread", "ovParseInvoice_", this, arguments); }
function ovParsePurchaseAgr_() { return lazyCall_("docread", "ovParsePurchaseAgr_", this, arguments); }
function ovParseSettlement_() { return lazyCall_("docread", "ovParseSettlement_", this, arguments); }
function ovParseTaxPay_() { return lazyCall_("docread", "ovParseTaxPay_", this, arguments); }
function ovTaxAgency_() { return lazyCall_("docread", "ovTaxAgency_", this, arguments); }
function ovToMarkdown_() { return lazyCall_("docread", "ovToMarkdown_", this, arguments); }
function ovUsDate_() { return lazyCall_("docread", "ovUsDate_", this, arguments); }
function ovUsDates_() { return lazyCall_("docread", "ovUsDates_", this, arguments); }
function registryAssign_() { return lazyCall_("docread", "registryAssign_", this, arguments); }
function registryClusters_() { return lazyCall_("docread", "registryClusters_", this, arguments); }
function registryEvents_() { return lazyCall_("docread", "registryEvents_", this, arguments); }
function registryParse() { return lazyCall_("docread", "registryParse", this, arguments); }
function registryParseFile_() { return lazyCall_("docread", "registryParseFile_", this, arguments); }
function registryParseOne_() { return lazyCall_("docread", "registryParseOne_", this, arguments); }
function registryRankGaps_() { return lazyCall_("docread", "registryRankGaps_", this, arguments); }
function registryRecoverOrphans_() { return lazyCall_("docread", "registryRecoverOrphans_", this, arguments); }
function registryRepairCauses_() { return lazyCall_("docread", "registryRepairCauses_", this, arguments); }
function registryStripHeader_() { return lazyCall_("docread", "registryStripHeader_", this, arguments); }
function registryToMarkdown_() { return lazyCall_("docread", "registryToMarkdown_", this, arguments); }
// ── ⑤ 사건처리·교차검증 대리 511개 ──
function akArchiveMd_() { return lazyCall_("caseproc", "akArchiveMd_", this, arguments); }
function akCasesWithKey_() { return lazyCall_("caseproc", "akCasesWithKey_", this, arguments); }
function akGiftTaxable_() { return lazyCall_("caseproc", "akGiftTaxable_", this, arguments); }
function akKeyFile_() { return lazyCall_("caseproc", "akKeyFile_", this, arguments); }
function akLoadKey_() { return lazyCall_("caseproc", "akLoadKey_", this, arguments); }
function akNoSourceDocs_() { return lazyCall_("caseproc", "akNoSourceDocs_", this, arguments); }
function akOldTransferDate_() { return lazyCall_("caseproc", "akOldTransferDate_", this, arguments); }
function akParseFormResult_() { return lazyCall_("caseproc", "akParseFormResult_", this, arguments); }
function akPaySlipAmount_() { return lazyCall_("caseproc", "akPaySlipAmount_", this, arguments); }
function akProcessAudit_() { return lazyCall_("caseproc", "akProcessAudit_", this, arguments); }
function akProg_() { return lazyCall_("caseproc", "akProg_", this, arguments); }
function akQuestionKind_() { return lazyCall_("caseproc", "akQuestionKind_", this, arguments); }
function akReadCase_() { return lazyCall_("caseproc", "akReadCase_", this, arguments); }
function akResultFolder_() { return lazyCall_("caseproc", "akResultFolder_", this, arguments); }
function akResultOldFolders_() { return lazyCall_("caseproc", "akResultOldFolders_", this, arguments); }
function akReturnOwner_() { return lazyCall_("caseproc", "akReturnOwner_", this, arguments); }
function akRunCase0_() { return lazyCall_("caseproc", "akRunCase0_", this, arguments); }
function akRunCase_() { return lazyCall_("caseproc", "akRunCase_", this, arguments); }
function akSame_() { return lazyCall_("caseproc", "akSame_", this, arguments); }
function akSandbox_() { return lazyCall_("caseproc", "akSandbox_", this, arguments); }
function akSaveSt_() { return lazyCall_("caseproc", "akSaveSt_", this, arguments); }
function akToolValues_() { return lazyCall_("caseproc", "akToolValues_", this, arguments); }
function akTrace_() { return lazyCall_("caseproc", "akTrace_", this, arguments); }
function akTransferEngine_() { return lazyCall_("caseproc", "akTransferEngine_", this, arguments); }
function akTransferInputs_() { return lazyCall_("caseproc", "akTransferInputs_", this, arguments); }
function akUsable_() { return lazyCall_("caseproc", "akUsable_", this, arguments); }
function akZeroReturn_() { return lazyCall_("caseproc", "akZeroReturn_", this, arguments); }
function answerKeyDraft_() { return lazyCall_("caseproc", "answerKeyDraft_", this, arguments); }
function answerKeyForReport_() { return lazyCall_("caseproc", "answerKeyForReport_", this, arguments); }
function answerKeyGet_() { return lazyCall_("caseproc", "answerKeyGet_", this, arguments); }
function answerKeyLast_() { return lazyCall_("caseproc", "answerKeyLast_", this, arguments); }
function answerKeyRun_() { return lazyCall_("caseproc", "answerKeyRun_", this, arguments); }
function answerKeySave_() { return lazyCall_("caseproc", "answerKeySave_", this, arguments); }
function answerKeyTrace_() { return lazyCall_("caseproc", "answerKeyTrace_", this, arguments); }
function caseProc0_() { return lazyCall_("caseproc", "caseProc0_", this, arguments); }
function caseProcAdvisoryItems_() { return lazyCall_("caseproc", "caseProcAdvisoryItems_", this, arguments); }
function caseProcAgeAt_() { return lazyCall_("caseproc", "caseProcAgeAt_", this, arguments); }
function caseProcAlreadyFiled_() { return lazyCall_("caseproc", "caseProcAlreadyFiled_", this, arguments); }
function caseProcAppealSummary_() { return lazyCall_("caseproc", "caseProcAppealSummary_", this, arguments); }
function caseProcApplyLog_() { return lazyCall_("caseproc", "caseProcApplyLog_", this, arguments); }
function caseProcApply_() { return lazyCall_("caseproc", "caseProcApply_", this, arguments); }
function caseProcBaseCands_() { return lazyCall_("caseproc", "caseProcBaseCands_", this, arguments); }
function caseProcBaseDateCands_() { return lazyCall_("caseproc", "caseProcBaseDateCands_", this, arguments); }
function caseProcBaseDateCheck_() { return lazyCall_("caseproc", "caseProcBaseDateCheck_", this, arguments); }
function caseProcBasic0_() { return lazyCall_("caseproc", "caseProcBasic0_", this, arguments); }
function caseProcBasic_() { return lazyCall_("caseproc", "caseProcBasic_", this, arguments); }
function caseProcBlockingWarns_() { return lazyCall_("caseproc", "caseProcBlockingWarns_", this, arguments); }
function caseProcBundleCands_() { return lazyCall_("caseproc", "caseProcBundleCands_", this, arguments); }
function caseProcBundlePages_() { return lazyCall_("caseproc", "caseProcBundlePages_", this, arguments); }
function caseProcBundleParts_() { return lazyCall_("caseproc", "caseProcBundleParts_", this, arguments); }
function caseProcCalcCut_() { return lazyCall_("caseproc", "caseProcCalcCut_", this, arguments); }
function caseProcCalcHints_() { return lazyCall_("caseproc", "caseProcCalcHints_", this, arguments); }
function caseProcCalcIn_() { return lazyCall_("caseproc", "caseProcCalcIn_", this, arguments); }
function caseProcCalcVals_() { return lazyCall_("caseproc", "caseProcCalcVals_", this, arguments); }
function caseProcCalc_() { return lazyCall_("caseproc", "caseProcCalc_", this, arguments); }
function caseProcCashGift_() { return lazyCall_("caseproc", "caseProcCashGift_", this, arguments); }
function caseProcChatTexts_() { return lazyCall_("caseproc", "caseProcChatTexts_", this, arguments); }
function caseProcCleanCands_() { return lazyCall_("caseproc", "caseProcCleanCands_", this, arguments); }
function caseProcCleanName_() { return lazyCall_("caseproc", "caseProcCleanName_", this, arguments); }
function caseProcDateCheck_() { return lazyCall_("caseproc", "caseProcDateCheck_", this, arguments); }
function caseProcDocSignalsFrom_() { return lazyCall_("caseproc", "caseProcDocSignalsFrom_", this, arguments); }
function caseProcDongHoOf_() { return lazyCall_("caseproc", "caseProcDongHoOf_", this, arguments); }
function caseProcDueSame_() { return lazyCall_("caseproc", "caseProcDueSame_", this, arguments); }
function caseProcDue_() { return lazyCall_("caseproc", "caseProcDue_", this, arguments); }
function caseProcDupDrop_() { return lazyCall_("caseproc", "caseProcDupDrop_", this, arguments); }
function caseProcEvTypes_() { return lazyCall_("caseproc", "caseProcEvTypes_", this, arguments); }
function caseProcEvidenceBaseDates_() { return lazyCall_("caseproc", "caseProcEvidenceBaseDates_", this, arguments); }
function caseProcEvidenceParties_() { return lazyCall_("caseproc", "caseProcEvidenceParties_", this, arguments); }
function caseProcEvidence_() { return lazyCall_("caseproc", "caseProcEvidence_", this, arguments); }
function caseProcExpandBundles_() { return lazyCall_("caseproc", "caseProcExpandBundles_", this, arguments); }
function caseProcFactsView_() { return lazyCall_("caseproc", "caseProcFactsView_", this, arguments); }
function caseProcFiles0_() { return lazyCall_("caseproc", "caseProcFiles0_", this, arguments); }
function caseProcGiWhy_() { return lazyCall_("caseproc", "caseProcGiWhy_", this, arguments); }
function caseProcGiftClass_() { return lazyCall_("caseproc", "caseProcGiftClass_", this, arguments); }
function caseProcGiftInhFacts_() { return lazyCall_("caseproc", "caseProcGiftInhFacts_", this, arguments); }
function caseProcGiftRetWhy_() { return lazyCall_("caseproc", "caseProcGiftRetWhy_", this, arguments); }
function caseProcGraspCheck_() { return lazyCall_("caseproc", "caseProcGraspCheck_", this, arguments); }
function caseProcGraspMore_() { return lazyCall_("caseproc", "caseProcGraspMore_", this, arguments); }
function caseProcGrasp_() { return lazyCall_("caseproc", "caseProcGrasp_", this, arguments); }
function caseProcHasFiled_() { return lazyCall_("caseproc", "caseProcHasFiled_", this, arguments); }
function caseProcHypTexts_() { return lazyCall_("caseproc", "caseProcHypTexts_", this, arguments); }
function caseProcInhAssetItems_() { return lazyCall_("caseproc", "caseProcInhAssetItems_", this, arguments); }
function caseProcInhBankRoute_() { return lazyCall_("caseproc", "caseProcInhBankRoute_", this, arguments); }
function caseProcInhClaimGifts_() { return lazyCall_("caseproc", "caseProcInhClaimGifts_", this, arguments); }
function caseProcInhDeedHeirs_() { return lazyCall_("caseproc", "caseProcInhDeedHeirs_", this, arguments); }
function caseProcInhFacts0_() { return lazyCall_("caseproc", "caseProcInhFacts0_", this, arguments); }
function caseProcInhHeirSet_() { return lazyCall_("caseproc", "caseProcInhHeirSet_", this, arguments); }
function caseProcInhSepDiv_() { return lazyCall_("caseproc", "caseProcInhSepDiv_", this, arguments); }
function caseProcInhSpouse_() { return lazyCall_("caseproc", "caseProcInhSpouse_", this, arguments); }
function caseProcIntakeText_() { return lazyCall_("caseproc", "caseProcIntakeText_", this, arguments); }
function caseProcIsAdvisory_() { return lazyCall_("caseproc", "caseProcIsAdvisory_", this, arguments); }
function caseProcIsLandKind_() { return lazyCall_("caseproc", "caseProcIsLandKind_", this, arguments); }
function caseProcIsOutputDocFor_() { return lazyCall_("caseproc", "caseProcIsOutputDocFor_", this, arguments); }
function caseProcJoinPages_() { return lazyCall_("caseproc", "caseProcJoinPages_", this, arguments); }
function caseProcKrAmount_() { return lazyCall_("caseproc", "caseProcKrAmount_", this, arguments); }
function caseProcKrDate_() { return lazyCall_("caseproc", "caseProcKrDate_", this, arguments); }
function caseProcLedger_() { return lazyCall_("caseproc", "caseProcLedger_", this, arguments); }
function caseProcLogLines_() { return lazyCall_("caseproc", "caseProcLogLines_", this, arguments); }
function caseProcLooksAddr_() { return lazyCall_("caseproc", "caseProcLooksAddr_", this, arguments); }
function caseProcLooksMemo_() { return lazyCall_("caseproc", "caseProcLooksMemo_", this, arguments); }
function caseProcLooksTranslation_() { return lazyCall_("caseproc", "caseProcLooksTranslation_", this, arguments); }
function caseProcLotOf_() { return lazyCall_("caseproc", "caseProcLotOf_", this, arguments); }
function caseProcMemoCands_() { return lazyCall_("caseproc", "caseProcMemoCands_", this, arguments); }
function caseProcMemoCross_() { return lazyCall_("caseproc", "caseProcMemoCross_", this, arguments); }
function caseProcMemoFactCands_() { return lazyCall_("caseproc", "caseProcMemoFactCands_", this, arguments); }
function caseProcMemoTexts_() { return lazyCall_("caseproc", "caseProcMemoTexts_", this, arguments); }
function caseProcNameClaims_() { return lazyCall_("caseproc", "caseProcNameClaims_", this, arguments); }
function caseProcNameTax_() { return lazyCall_("caseproc", "caseProcNameTax_", this, arguments); }
function caseProcNewDocChecks_() { return lazyCall_("caseproc", "caseProcNewDocChecks_", this, arguments); }
function caseProcNexFindFile_() { return lazyCall_("caseproc", "caseProcNexFindFile_", this, arguments); }
function caseProcNexSimilar_() { return lazyCall_("caseproc", "caseProcNexSimilar_", this, arguments); }
function caseProcNexView_() { return lazyCall_("caseproc", "caseProcNexView_", this, arguments); }
function caseProcNm_() { return lazyCall_("caseproc", "caseProcNm_", this, arguments); }
function caseProcNoteUsed_() { return lazyCall_("caseproc", "caseProcNoteUsed_", this, arguments); }
function caseProcNumPrint_() { return lazyCall_("caseproc", "caseProcNumPrint_", this, arguments); }
function caseProcOpenInputs_() { return lazyCall_("caseproc", "caseProcOpenInputs_", this, arguments); }
function caseProcOutput_() { return lazyCall_("caseproc", "caseProcOutput_", this, arguments); }
function caseProcOverseasFacts_() { return lazyCall_("caseproc", "caseProcOverseasFacts_", this, arguments); }
function caseProcOverseasOrig_() { return lazyCall_("caseproc", "caseProcOverseasOrig_", this, arguments); }
function caseProcOverview0_() { return lazyCall_("caseproc", "caseProcOverview0_", this, arguments); }
function caseProcOverview_() { return lazyCall_("caseproc", "caseProcOverview_", this, arguments); }
function caseProcPageMark_() { return lazyCall_("caseproc", "caseProcPageMark_", this, arguments); }
function caseProcParagraphs_() { return lazyCall_("caseproc", "caseProcParagraphs_", this, arguments); }
function caseProcParsed_() { return lazyCall_("caseproc", "caseProcParsed_", this, arguments); }
function caseProcPdfApply_() { return lazyCall_("caseproc", "caseProcPdfApply_", this, arguments); }
function caseProcPdfPlan_() { return lazyCall_("caseproc", "caseProcPdfPlan_", this, arguments); }
function caseProcPdfReflat_() { return lazyCall_("caseproc", "caseProcPdfReflat_", this, arguments); }
function caseProcPersonIn_() { return lazyCall_("caseproc", "caseProcPersonIn_", this, arguments); }
function caseProcPriorEventByName_() { return lazyCall_("caseproc", "caseProcPriorEventByName_", this, arguments); }
function caseProcPriorGiftWhy_() { return lazyCall_("caseproc", "caseProcPriorGiftWhy_", this, arguments); }
function caseProcReadListSave_() { return lazyCall_("caseproc", "caseProcReadListSave_", this, arguments); }
function caseProcReadListStem_() { return lazyCall_("caseproc", "caseProcReadListStem_", this, arguments); }
function caseProcReadList_() { return lazyCall_("caseproc", "caseProcReadList_", this, arguments); }
function caseProcReadScope_() { return lazyCall_("caseproc", "caseProcReadScope_", this, arguments); }
function caseProcReferenceDocs_() { return lazyCall_("caseproc", "caseProcReferenceDocs_", this, arguments); }
function caseProcRenamePlan_() { return lazyCall_("caseproc", "caseProcRenamePlan_", this, arguments); }
function caseProcReviewDoc_() { return lazyCall_("caseproc", "caseProcReviewDoc_", this, arguments); }
function caseProcRouteLines_() { return lazyCall_("caseproc", "caseProcRouteLines_", this, arguments); }
function caseProcRrnCross_() { return lazyCall_("caseproc", "caseProcRrnCross_", this, arguments); }
function caseProcSamePlace_() { return lazyCall_("caseproc", "caseProcSamePlace_", this, arguments); }
function caseProcSavePdf_() { return lazyCall_("caseproc", "caseProcSavePdf_", this, arguments); }
function caseProcSave_() { return lazyCall_("caseproc", "caseProcSave_", this, arguments); }
function caseProcScanCands_() { return lazyCall_("caseproc", "caseProcScanCands_", this, arguments); }
function caseProcScanSaved_() { return lazyCall_("caseproc", "caseProcScanSaved_", this, arguments); }
function caseProcScanSeq_() { return lazyCall_("caseproc", "caseProcScanSeq_", this, arguments); }
function caseProcScanUnique_() { return lazyCall_("caseproc", "caseProcScanUnique_", this, arguments); }
function caseProcScenarioSet_() { return lazyCall_("caseproc", "caseProcScenarioSet_", this, arguments); }
function caseProcScenario_() { return lazyCall_("caseproc", "caseProcScenario_", this, arguments); }
function caseProcSepTax_() { return lazyCall_("caseproc", "caseProcSepTax_", this, arguments); }
function caseProcSplitCands_() { return lazyCall_("caseproc", "caseProcSplitCands_", this, arguments); }
function caseProcSplitDirs_() { return lazyCall_("caseproc", "caseProcSplitDirs_", this, arguments); }
function caseProcSplitPages_() { return lazyCall_("caseproc", "caseProcSplitPages_", this, arguments); }
function caseProcSplitSaved_() { return lazyCall_("caseproc", "caseProcSplitSaved_", this, arguments); }
function caseProcStatus_() { return lazyCall_("caseproc", "caseProcStatus_", this, arguments); }
function caseProcSubmitPlan_() { return lazyCall_("caseproc", "caseProcSubmitPlan_", this, arguments); }
function caseProcSubmitSave_() { return lazyCall_("caseproc", "caseProcSubmitSave_", this, arguments); }
function caseProcSupplyOf_() { return lazyCall_("caseproc", "caseProcSupplyOf_", this, arguments); }
function caseProcSyncTaxpayer_() { return lazyCall_("caseproc", "caseProcSyncTaxpayer_", this, arguments); }
function caseProcTableBankDocs_() { return lazyCall_("caseproc", "caseProcTableBankDocs_", this, arguments); }
function caseProcTableBankResult_() { return lazyCall_("caseproc", "caseProcTableBankResult_", this, arguments); }
function caseProcTableBankSeen_() { return lazyCall_("caseproc", "caseProcTableBankSeen_", this, arguments); }
function caseProcTool_() { return lazyCall_("caseproc", "caseProcTool_", this, arguments); }
function caseProcUnzipAll_() { return lazyCall_("caseproc", "caseProcUnzipAll_", this, arguments); }
function caseProcUnzipFolderOf_() { return lazyCall_("caseproc", "caseProcUnzipFolderOf_", this, arguments); }
function caseProcUsd_() { return lazyCall_("caseproc", "caseProcUsd_", this, arguments); }
function caseProcUserView_() { return lazyCall_("caseproc", "caseProcUserView_", this, arguments); }
function caseProcValueUndo_() { return lazyCall_("caseproc", "caseProcValueUndo_", this, arguments); }
function caseProcZipEntries_() { return lazyCall_("caseproc", "caseProcZipEntries_", this, arguments); }
function caseProcZipPresence_() { return lazyCall_("caseproc", "caseProcZipPresence_", this, arguments); }
function cpAnswerValueNorm_() { return lazyCall_("caseproc", "cpAnswerValueNorm_", this, arguments); }
function cpBldStructName_() { return lazyCall_("caseproc", "cpBldStructName_", this, arguments); }
function cpBldUseNo_() { return lazyCall_("caseproc", "cpBldUseNo_", this, arguments); }
function cpBuilding_() { return lazyCall_("caseproc", "cpBuilding_", this, arguments); }
function cpEumLand_() { return lazyCall_("caseproc", "cpEumLand_", this, arguments); }
function cpLandUse_() { return lazyCall_("caseproc", "cpLandUse_", this, arguments); }
function cpNexPrereadWake_() { return lazyCall_("caseproc", "cpNexPrereadWake_", this, arguments); }
function cpOcrBatch_() { return lazyCall_("caseproc", "cpOcrBatch_", this, arguments); }
function cpOcrProbe_() { return lazyCall_("caseproc", "cpOcrProbe_", this, arguments); }
function cpOutsideOne_() { return lazyCall_("caseproc", "cpOutsideOne_", this, arguments); }
function cpPermitApplies_() { return lazyCall_("caseproc", "cpPermitApplies_", this, arguments); }
function cpReadRouteGas_() { return lazyCall_("caseproc", "cpReadRouteGas_", this, arguments); }
function cpSecuredBuilding_() { return lazyCall_("caseproc", "cpSecuredBuilding_", this, arguments); }
function cpZone_() { return lazyCall_("caseproc", "cpZone_", this, arguments); }
function cpfAccountKey_() { return lazyCall_("caseproc", "cpfAccountKey_", this, arguments); }
function cpfAssetFullKey_() { return lazyCall_("caseproc", "cpfAssetFullKey_", this, arguments); }
function cpfAssetKey_() { return lazyCall_("caseproc", "cpfAssetKey_", this, arguments); }
function cpfAssetParts_() { return lazyCall_("caseproc", "cpfAssetParts_", this, arguments); }
function cpfBadName_() { return lazyCall_("caseproc", "cpfBadName_", this, arguments); }
function cpfBankName_() { return lazyCall_("caseproc", "cpfBankName_", this, arguments); }
function cpfBankRow_() { return lazyCall_("caseproc", "cpfBankRow_", this, arguments); }
function cpfBlankTemplateHelp_() { return lazyCall_("caseproc", "cpfBlankTemplateHelp_", this, arguments); }
function cpfCheckOf_() { return lazyCall_("caseproc", "cpfCheckOf_", this, arguments); }
function cpfCommon_() { return lazyCall_("caseproc", "cpfCommon_", this, arguments); }
function cpfCompFacts_() { return lazyCall_("caseproc", "cpfCompFacts_", this, arguments); }
function cpfCompKind_() { return lazyCall_("caseproc", "cpfCompKind_", this, arguments); }
function cpfCouples_() { return lazyCall_("caseproc", "cpfCouples_", this, arguments); }
function cpfCreditorAddr_() { return lazyCall_("caseproc", "cpfCreditorAddr_", this, arguments); }
function cpfDate_() { return lazyCall_("caseproc", "cpfDate_", this, arguments); }
function cpfFile_() { return lazyCall_("caseproc", "cpfFile_", this, arguments); }
function cpfFromResult_() { return lazyCall_("caseproc", "cpfFromResult_", this, arguments); }
function cpfKeysFinish_() { return lazyCall_("caseproc", "cpfKeysFinish_", this, arguments); }
function cpfLabelKind_() { return lazyCall_("caseproc", "cpfLabelKind_", this, arguments); }
function cpfLikelyName_() { return lazyCall_("caseproc", "cpfLikelyName_", this, arguments); }
function cpfMask_() { return lazyCall_("caseproc", "cpfMask_", this, arguments); }
function cpfName_() { return lazyCall_("caseproc", "cpfName_", this, arguments); }
function cpfNormalize_() { return lazyCall_("caseproc", "cpfNormalize_", this, arguments); }
function cpfNounLike_() { return lazyCall_("caseproc", "cpfNounLike_", this, arguments); }
function cpfNum_() { return lazyCall_("caseproc", "cpfNum_", this, arguments); }
function cpfOcrConf_() { return lazyCall_("caseproc", "cpfOcrConf_", this, arguments); }
function cpfPageAt_() { return lazyCall_("caseproc", "cpfPageAt_", this, arguments); }
function cpfPageMarks_() { return lazyCall_("caseproc", "cpfPageMarks_", this, arguments); }
function cpfPayerDeals_() { return lazyCall_("caseproc", "cpfPayerDeals_", this, arguments); }
function cpfPersonKey_() { return lazyCall_("caseproc", "cpfPersonKey_", this, arguments); }
function cpfPipeRows_() { return lazyCall_("caseproc", "cpfPipeRows_", this, arguments); }
function cpfRegHeads_() { return lazyCall_("caseproc", "cpfRegHeads_", this, arguments); }
function cpfRegLists_() { return lazyCall_("caseproc", "cpfRegLists_", this, arguments); }
function cpfRoadKey_() { return lazyCall_("caseproc", "cpfRoadKey_", this, arguments); }
function cpfRowValue_() { return lazyCall_("caseproc", "cpfRowValue_", this, arguments); }
function cpfShare_() { return lazyCall_("caseproc", "cpfShare_", this, arguments); }
function cpfSheetRows_() { return lazyCall_("caseproc", "cpfSheetRows_", this, arguments); }
function cpfTextRows_() { return lazyCall_("caseproc", "cpfTextRows_", this, arguments); }
function cxAiJudgedList_() { return lazyCall_("caseproc", "cxAiJudgedList_", this, arguments); }
function cxAiOn_() { return lazyCall_("caseproc", "cxAiOn_", this, arguments); }
function cxAiReportFrom_() { return lazyCall_("caseproc", "cxAiReportFrom_", this, arguments); }
function cxAkSame_() { return lazyCall_("caseproc", "cxAkSame_", this, arguments); }
function cxAk_() { return lazyCall_("caseproc", "cxAk_", this, arguments); }
function cxAnswerRecord_() { return lazyCall_("caseproc", "cxAnswerRecord_", this, arguments); }
function cxAskOrder_() { return lazyCall_("caseproc", "cxAskOrder_", this, arguments); }
function cxBindCheckGI_() { return lazyCall_("caseproc", "cxBindCheckGI_", this, arguments); }
function cxBindCheck_() { return lazyCall_("caseproc", "cxBindCheck_", this, arguments); }
function cxBindGI_() { return lazyCall_("caseproc", "cxBindGI_", this, arguments); }
function cxBind_() { return lazyCall_("caseproc", "cxBind_", this, arguments); }
function cxCallAi_() { return lazyCall_("caseproc", "cxCallAi_", this, arguments); }
function cxCaseRows_() { return lazyCall_("caseproc", "cxCaseRows_", this, arguments); }
function cxCaseSummary_() { return lazyCall_("caseproc", "cxCaseSummary_", this, arguments); }
function cxContextFor_() { return lazyCall_("caseproc", "cxContextFor_", this, arguments); }
function cxContractList_() { return lazyCall_("caseproc", "cxContractList_", this, arguments); }
function cxContracts_() { return lazyCall_("caseproc", "cxContracts_", this, arguments); }
function cxCopyKey_() { return lazyCall_("caseproc", "cxCopyKey_", this, arguments); }
function cxDateOk_() { return lazyCall_("caseproc", "cxDateOk_", this, arguments); }
function cxDateWeight_() { return lazyCall_("caseproc", "cxDateWeight_", this, arguments); }
function cxDays_() { return lazyCall_("caseproc", "cxDays_", this, arguments); }
function cxDocTextByName_() { return lazyCall_("caseproc", "cxDocTextByName_", this, arguments); }
function cxEstateRoster_() { return lazyCall_("caseproc", "cxEstateRoster_", this, arguments); }
function cxFactsFromParsed_() { return lazyCall_("caseproc", "cxFactsFromParsed_", this, arguments); }
function cxFacts_() { return lazyCall_("caseproc", "cxFacts_", this, arguments); }
function cxFilesIn_() { return lazyCall_("caseproc", "cxFilesIn_", this, arguments); }
function cxFolderChars_() { return lazyCall_("caseproc", "cxFolderChars_", this, arguments); }
function cxGiftWindows_() { return lazyCall_("caseproc", "cxGiftWindows_", this, arguments); }
function cxGraphCheck_() { return lazyCall_("caseproc", "cxGraphCheck_", this, arguments); }
function cxGraph_() { return lazyCall_("caseproc", "cxGraph_", this, arguments); }
function cxHash_() { return lazyCall_("caseproc", "cxHash_", this, arguments); }
function cxHoldDelta_() { return lazyCall_("caseproc", "cxHoldDelta_", this, arguments); }
function cxInhSummary_() { return lazyCall_("caseproc", "cxInhSummary_", this, arguments); }
function cxInlineTransfer_() { return lazyCall_("caseproc", "cxInlineTransfer_", this, arguments); }
function cxIssueText_() { return lazyCall_("caseproc", "cxIssueText_", this, arguments); }
function cxIssuesFromItems_() { return lazyCall_("caseproc", "cxIssuesFromItems_", this, arguments); }
function cxJudgeField_() { return lazyCall_("caseproc", "cxJudgeField_", this, arguments); }
function cxJudge_() { return lazyCall_("caseproc", "cxJudge_", this, arguments); }
function cxKindOf_() { return lazyCall_("caseproc", "cxKindOf_", this, arguments); }
function cxLawChecks_() { return lazyCall_("caseproc", "cxLawChecks_", this, arguments); }
function cxLeaseAtDeath_() { return lazyCall_("caseproc", "cxLeaseAtDeath_", this, arguments); }
function cxLogUserAnswer_() { return lazyCall_("caseproc", "cxLogUserAnswer_", this, arguments); }
function cxMarkCopies_() { return lazyCall_("caseproc", "cxMarkCopies_", this, arguments); }
function cxMask_() { return lazyCall_("caseproc", "cxMask_", this, arguments); }
function cxModelFor_() { return lazyCall_("caseproc", "cxModelFor_", this, arguments); }
function cxMoneyKinds_() { return lazyCall_("caseproc", "cxMoneyKinds_", this, arguments); }
function cxMoneyLinks_() { return lazyCall_("caseproc", "cxMoneyLinks_", this, arguments); }
function cxNormV_() { return lazyCall_("caseproc", "cxNormV_", this, arguments); }
function cxOtherGifts_() { return lazyCall_("caseproc", "cxOtherGifts_", this, arguments); }
function cxOwnerAssets_() { return lazyCall_("caseproc", "cxOwnerAssets_", this, arguments); }
function cxParseAnswers_() { return lazyCall_("caseproc", "cxParseAnswers_", this, arguments); }
function cxPersonChecks_() { return lazyCall_("caseproc", "cxPersonChecks_", this, arguments); }
function cxReadCase_() { return lazyCall_("caseproc", "cxReadCase_", this, arguments); }
function cxRefind_() { return lazyCall_("caseproc", "cxRefind_", this, arguments); }
function cxRegRows_() { return lazyCall_("caseproc", "cxRegRows_", this, arguments); }
function cxRelEvidenceText_() { return lazyCall_("caseproc", "cxRelEvidenceText_", this, arguments); }
function cxRelEvidence_() { return lazyCall_("caseproc", "cxRelEvidence_", this, arguments); }
function cxResolve0_() { return lazyCall_("caseproc", "cxResolve0_", this, arguments); }
function cxResolve_() { return lazyCall_("caseproc", "cxResolve_", this, arguments); }
function cxRole_() { return lazyCall_("caseproc", "cxRole_", this, arguments); }
function cxSetPath_() { return lazyCall_("caseproc", "cxSetPath_", this, arguments); }
function cxShape_() { return lazyCall_("caseproc", "cxShape_", this, arguments); }
function cxSnippets_() { return lazyCall_("caseproc", "cxSnippets_", this, arguments); }
function cxSpecialHints_() { return lazyCall_("caseproc", "cxSpecialHints_", this, arguments); }
function cxSupport_() { return lazyCall_("caseproc", "cxSupport_", this, arguments); }
function cxSure_() { return lazyCall_("caseproc", "cxSure_", this, arguments); }
function cxTimeOrder_() { return lazyCall_("caseproc", "cxTimeOrder_", this, arguments); }
function cxTrJudgeMaterials_() { return lazyCall_("caseproc", "cxTrJudgeMaterials_", this, arguments); }
function cxValVariants_() { return lazyCall_("caseproc", "cxValVariants_", this, arguments); }
function cxValidAnswer_() { return lazyCall_("caseproc", "cxValidAnswer_", this, arguments); }
function cxWeighDateItems_() { return lazyCall_("caseproc", "cxWeighDateItems_", this, arguments); }
function cxYears_() { return lazyCall_("caseproc", "cxYears_", this, arguments); }
function cxaCardByWords_() { return lazyCall_("caseproc", "cxaCardByWords_", this, arguments); }
function cxaCardOf_() { return lazyCall_("caseproc", "cxaCardOf_", this, arguments); }
function cxaGuessTax_() { return lazyCall_("caseproc", "cxaGuessTax_", this, arguments); }
function cxaMerge_() { return lazyCall_("caseproc", "cxaMerge_", this, arguments); }
function cxaNormV_() { return lazyCall_("caseproc", "cxaNormV_", this, arguments); }
function cxaTax_() { return lazyCall_("caseproc", "cxaTax_", this, arguments); }
function cxaTrAssetField_() { return lazyCall_("caseproc", "cxaTrAssetField_", this, arguments); }
function cxgCalcFields_() { return lazyCall_("caseproc", "cxgCalcFields_", this, arguments); }
function cxgEdit1_() { return lazyCall_("caseproc", "cxgEdit1_", this, arguments); }
function cxgFactNum_() { return lazyCall_("caseproc", "cxgFactNum_", this, arguments); }
function cxgFieldKind_() { return lazyCall_("caseproc", "cxgFieldKind_", this, arguments); }
function cxgFrac_() { return lazyCall_("caseproc", "cxgFrac_", this, arguments); }
function cxgName_() { return lazyCall_("caseproc", "cxgName_", this, arguments); }
function cxgNorm_() { return lazyCall_("caseproc", "cxgNorm_", this, arguments); }
function cxgNumOrDate_() { return lazyCall_("caseproc", "cxgNumOrDate_", this, arguments); }
function cxgSame_() { return lazyCall_("caseproc", "cxgSame_", this, arguments); }
function cxgScope_() { return lazyCall_("caseproc", "cxgScope_", this, arguments); }
function cxgSubject_() { return lazyCall_("caseproc", "cxgSubject_", this, arguments); }
function cxgValueCheck_() { return lazyCall_("caseproc", "cxgValueCheck_", this, arguments); }
function cxgValueFields_() { return lazyCall_("caseproc", "cxgValueFields_", this, arguments); }
function cxgValueOf_() { return lazyCall_("caseproc", "cxgValueOf_", this, arguments); }
function cxmtBankLines_() { return lazyCall_("caseproc", "cxmtBankLines_", this, arguments); }
function cxmtBank_() { return lazyCall_("caseproc", "cxmtBank_", this, arguments); }
function cxmtChk_() { return lazyCall_("caseproc", "cxmtChk_", this, arguments); }
function cxmtContractPays_() { return lazyCall_("caseproc", "cxmtContractPays_", this, arguments); }
function cxmtDate_() { return lazyCall_("caseproc", "cxmtDate_", this, arguments); }
function cxmtDays_() { return lazyCall_("caseproc", "cxmtDays_", this, arguments); }
function cxmtDedupPays_() { return lazyCall_("caseproc", "cxmtDedupPays_", this, arguments); }
function cxmtFileKey_() { return lazyCall_("caseproc", "cxmtFileKey_", this, arguments); }
function cxmtGroupKey_() { return lazyCall_("caseproc", "cxmtGroupKey_", this, arguments); }
function cxmtName_() { return lazyCall_("caseproc", "cxmtName_", this, arguments); }
function cxmtNum_() { return lazyCall_("caseproc", "cxmtNum_", this, arguments); }
function cxmtOtherDoc_() { return lazyCall_("caseproc", "cxmtOtherDoc_", this, arguments); }
function cxmtOwnerLines_() { return lazyCall_("caseproc", "cxmtOwnerLines_", this, arguments); }
function cxmtPersonName_() { return lazyCall_("caseproc", "cxmtPersonName_", this, arguments); }
function cxmtRecHead_() { return lazyCall_("caseproc", "cxmtRecHead_", this, arguments); }
function cxmtReceipts_() { return lazyCall_("caseproc", "cxmtReceipts_", this, arguments); }
function cxmtSameAsset_() { return lazyCall_("caseproc", "cxmtSameAsset_", this, arguments); }
function cxmtSameBank_() { return lazyCall_("caseproc", "cxmtSameBank_", this, arguments); }
function cxmtSum_() { return lazyCall_("caseproc", "cxmtSum_", this, arguments); }
function cxmtSure_() { return lazyCall_("caseproc", "cxmtSure_", this, arguments); }
function cxmtTransferor_() { return lazyCall_("caseproc", "cxmtTransferor_", this, arguments); }
function cxmtWon_() { return lazyCall_("caseproc", "cxmtWon_", this, arguments); }
function famAddY_() { return lazyCall_("caseproc", "famAddY_", this, arguments); }
function famApplyEstatePriors_() { return lazyCall_("caseproc", "famApplyEstatePriors_", this, arguments); }
function famAutoEstatePrior_() { return lazyCall_("caseproc", "famAutoEstatePrior_", this, arguments); }
function famAutoPriorGift_() { return lazyCall_("caseproc", "famAutoPriorGift_", this, arguments); }
function famCases_() { return lazyCall_("caseproc", "famCases_", this, arguments); }
function famChainInputs_() { return lazyCall_("caseproc", "famChainInputs_", this, arguments); }
function famChainRun_() { return lazyCall_("caseproc", "famChainRun_", this, arguments); }
function famChildrenOf_() { return lazyCall_("caseproc", "famChildrenOf_", this, arguments); }
function famCorpFacts_() { return lazyCall_("caseproc", "famCorpFacts_", this, arguments); }
function famCorpFill_() { return lazyCall_("caseproc", "famCorpFill_", this, arguments); }
function famCorpSet_() { return lazyCall_("caseproc", "famCorpSet_", this, arguments); }
function famCorp_() { return lazyCall_("caseproc", "famCorp_", this, arguments); }
function famDebt_() { return lazyCall_("caseproc", "famDebt_", this, arguments); }
function famDrop_() { return lazyCall_("caseproc", "famDrop_", this, arguments); }
function famEmpty_() { return lazyCall_("caseproc", "famEmpty_", this, arguments); }
function famEvents_() { return lazyCall_("caseproc", "famEvents_", this, arguments); }
function famFile_() { return lazyCall_("caseproc", "famFile_", this, arguments); }
function famGenSkip_() { return lazyCall_("caseproc", "famGenSkip_", this, arguments); }
function famGiftDue_() { return lazyCall_("caseproc", "famGiftDue_", this, arguments); }
function famGiftReturn_() { return lazyCall_("caseproc", "famGiftReturn_", this, arguments); }
function famGiftValue_() { return lazyCall_("caseproc", "famGiftValue_", this, arguments); }
function famHas_() { return lazyCall_("caseproc", "famHas_", this, arguments); }
function famHoldings_() { return lazyCall_("caseproc", "famHoldings_", this, arguments); }
function famIsGift_() { return lazyCall_("caseproc", "famIsGift_", this, arguments); }
function famIsMinorAt_() { return lazyCall_("caseproc", "famIsMinorAt_", this, arguments); }
function famKept_() { return lazyCall_("caseproc", "famKept_", this, arguments); }
function famKeyOf_() { return lazyCall_("caseproc", "famKeyOf_", this, arguments); }
function famLoad_() { return lazyCall_("caseproc", "famLoad_", this, arguments); }
function famLoanGifts_() { return lazyCall_("caseproc", "famLoanGifts_", this, arguments); }
function famLog_() { return lazyCall_("caseproc", "famLog_", this, arguments); }
function famMutate_() { return lazyCall_("caseproc", "famMutate_", this, arguments); }
function famName_() { return lazyCall_("caseproc", "famName_", this, arguments); }
function famNorm_() { return lazyCall_("caseproc", "famNorm_", this, arguments); }
function famNum_() { return lazyCall_("caseproc", "famNum_", this, arguments); }
function famOwn_() { return lazyCall_("caseproc", "famOwn_", this, arguments); }
function famParentsOf_() { return lazyCall_("caseproc", "famParentsOf_", this, arguments); }
function famPct_() { return lazyCall_("caseproc", "famPct_", this, arguments); }
function famPersonSet_() { return lazyCall_("caseproc", "famPersonSet_", this, arguments); }
function famPerson_() { return lazyCall_("caseproc", "famPerson_", this, arguments); }
function famPlanCompute_() { return lazyCall_("caseproc", "famPlanCompute_", this, arguments); }
function famPlanLines_() { return lazyCall_("caseproc", "famPlanLines_", this, arguments); }
function famPlanRun_() { return lazyCall_("caseproc", "famPlanRun_", this, arguments); }
function famPriorForEstate_() { return lazyCall_("caseproc", "famPriorForEstate_", this, arguments); }
function famPriorGifts_() { return lazyCall_("caseproc", "famPriorGifts_", this, arguments); }
function famPut_() { return lazyCall_("caseproc", "famPut_", this, arguments); }
function famSaleNorm_() { return lazyCall_("caseproc", "famSaleNorm_", this, arguments); }
function famSame_() { return lazyCall_("caseproc", "famSame_", this, arguments); }
function famShareSet_() { return lazyCall_("caseproc", "famShareSet_", this, arguments); }
function famSpecial_() { return lazyCall_("caseproc", "famSpecial_", this, arguments); }
function famSplitSpecial_() { return lazyCall_("caseproc", "famSplitSpecial_", this, arguments); }
function famSpouseOf_() { return lazyCall_("caseproc", "famSpouseOf_", this, arguments); }
function famTimeline_() { return lazyCall_("caseproc", "famTimeline_", this, arguments); }
function famTransferSet_() { return lazyCall_("caseproc", "famTransferSet_", this, arguments); }
function famView_() { return lazyCall_("caseproc", "famView_", this, arguments); }
function famWon_() { return lazyCall_("caseproc", "famWon_", this, arguments); }
function famYmd_() { return lazyCall_("caseproc", "famYmd_", this, arguments); }
function ocrbCaseFolders_() { return lazyCall_("caseproc", "ocrbCaseFolders_", this, arguments); }
function ocrbCopyDup_() { return lazyCall_("caseproc", "ocrbCopyDup_", this, arguments); }
function ocrbDupKeys_() { return lazyCall_("caseproc", "ocrbDupKeys_", this, arguments); }
function ocrbFill_() { return lazyCall_("caseproc", "ocrbFill_", this, arguments); }
function ocrbImgSuspect_() { return lazyCall_("caseproc", "ocrbImgSuspect_", this, arguments); }
function ocrbKind_() { return lazyCall_("caseproc", "ocrbKind_", this, arguments); }
function ocrbLate_() { return lazyCall_("caseproc", "ocrbLate_", this, arguments); }
function ocrbPdfPages_() { return lazyCall_("caseproc", "ocrbPdfPages_", this, arguments); }
function ocrbSaveTick_() { return lazyCall_("caseproc", "ocrbSaveTick_", this, arguments); }
function ocrbSave_() { return lazyCall_("caseproc", "ocrbSave_", this, arguments); }
function ocrbThinMemory_() { return lazyCall_("caseproc", "ocrbThinMemory_", this, arguments); }
function ocrbVisOne_() { return lazyCall_("caseproc", "ocrbVisOne_", this, arguments); }
function ocrbVisPages_() { return lazyCall_("caseproc", "ocrbVisPages_", this, arguments); }
function ocrbWalk_() { return lazyCall_("caseproc", "ocrbWalk_", this, arguments); }
function tcApprItemFor_() { return lazyCall_("caseproc", "tcApprItemFor_", this, arguments); }
function tcAreaUnitRows_() { return lazyCall_("caseproc", "tcAreaUnitRows_", this, arguments); }
function tcBankFileText_() { return lazyCall_("caseproc", "tcBankFileText_", this, arguments); }
function tcBankRowKey_() { return lazyCall_("caseproc", "tcBankRowKey_", this, arguments); }
function tcBankStmtCost_() { return lazyCall_("caseproc", "tcBankStmtCost_", this, arguments); }
function tcBankStmtIncome_() { return lazyCall_("caseproc", "tcBankStmtIncome_", this, arguments); }
function tcBlobText_() { return lazyCall_("caseproc", "tcBlobText_", this, arguments); }
function tcBundleHay_() { return lazyCall_("caseproc", "tcBundleHay_", this, arguments); }
function tcBundleSplitAll_() { return lazyCall_("caseproc", "tcBundleSplitAll_", this, arguments); }
function tcBytesLatin1_() { return lazyCall_("caseproc", "tcBytesLatin1_", this, arguments); }
function tcCfbOpen_() { return lazyCall_("caseproc", "tcCfbOpen_", this, arguments); }
function tcCompObjBizLot_() { return lazyCall_("caseproc", "tcCompObjBizLot_", this, arguments); }
function tcCompObjByKind_() { return lazyCall_("caseproc", "tcCompObjByKind_", this, arguments); }
function tcCompObjCat_() { return lazyCall_("caseproc", "tcCompObjCat_", this, arguments); }
function tcCompObjGroups_() { return lazyCall_("caseproc", "tcCompObjGroups_", this, arguments); }
function tcContractItems_() { return lazyCall_("caseproc", "tcContractItems_", this, arguments); }
function tcContractParties1_() { return lazyCall_("caseproc", "tcContractParties1_", this, arguments); }
function tcCopyMarks_() { return lazyCall_("caseproc", "tcCopyMarks_", this, arguments); }
function tcCostLedger_() { return lazyCall_("caseproc", "tcCostLedger_", this, arguments); }
function tcCostSane_() { return lazyCall_("caseproc", "tcCostSane_", this, arguments); }
function tcCostTextItems_() { return lazyCall_("caseproc", "tcCostTextItems_", this, arguments); }
function tcCostVerdict_() { return lazyCall_("caseproc", "tcCostVerdict_", this, arguments); }
function tcCtCheckWhy_() { return lazyCall_("caseproc", "tcCtCheckWhy_", this, arguments); }
function tcDealChain_() { return lazyCall_("caseproc", "tcDealChain_", this, arguments); }
function tcGiftReturnParse_() { return lazyCall_("caseproc", "tcGiftReturnParse_", this, arguments); }
function tcHoldingLine_() { return lazyCall_("caseproc", "tcHoldingLine_", this, arguments); }
function tcHoldings_() { return lazyCall_("caseproc", "tcHoldings_", this, arguments); }
function tcInflateRaw_() { return lazyCall_("caseproc", "tcInflateRaw_", this, arguments); }
function tcJaegyeolParse_() { return lazyCall_("caseproc", "tcJaegyeolParse_", this, arguments); }
function tcJoinCands_() { return lazyCall_("caseproc", "tcJoinCands_", this, arguments); }
function tcKrMoney_() { return lazyCall_("caseproc", "tcKrMoney_", this, arguments); }
function tcLoanRepayParse_() { return lazyCall_("caseproc", "tcLoanRepayParse_", this, arguments); }
function tcLooksBankText_() { return lazyCall_("caseproc", "tcLooksBankText_", this, arguments); }
function tcMarkAcqCause_() { return lazyCall_("caseproc", "tcMarkAcqCause_", this, arguments); }
function tcMatMul_() { return lazyCall_("caseproc", "tcMatMul_", this, arguments); }
function tcMedBillParse_() { return lazyCall_("caseproc", "tcMedBillParse_", this, arguments); }
function tcMedPayRows_() { return lazyCall_("caseproc", "tcMedPayRows_", this, arguments); }
function tcMedSummaryParse_() { return lazyCall_("caseproc", "tcMedSummaryParse_", this, arguments); }
function tcMimeFix_() { return lazyCall_("caseproc", "tcMimeFix_", this, arguments); }
function tcObjectionDetail_() { return lazyCall_("caseproc", "tcObjectionDetail_", this, arguments); }
function tcOcrBigImage_() { return lazyCall_("caseproc", "tcOcrBigImage_", this, arguments); }
function tcPageSrc_() { return lazyCall_("caseproc", "tcPageSrc_", this, arguments); }
function tcPdfConvName_() { return lazyCall_("caseproc", "tcPdfConvName_", this, arguments); }
function tcPdfConvPhotos_() { return lazyCall_("caseproc", "tcPdfConvPhotos_", this, arguments); }
function tcPdfImgFill_() { return lazyCall_("caseproc", "tcPdfImgFill_", this, arguments); }
function tcPdfImgPageList_() { return lazyCall_("caseproc", "tcPdfImgPageList_", this, arguments); }
function tcPdfOnePage_() { return lazyCall_("caseproc", "tcPdfOnePage_", this, arguments); }
function tcPdfPages_() { return lazyCall_("caseproc", "tcPdfPages_", this, arguments); }
function tcPdfTok_() { return lazyCall_("caseproc", "tcPdfTok_", this, arguments); }
function tcPdfVariant_() { return lazyCall_("caseproc", "tcPdfVariant_", this, arguments); }
function tcPptxText_() { return lazyCall_("caseproc", "tcPptxText_", this, arguments); }
function tcPriorCalcParse_() { return lazyCall_("caseproc", "tcPriorCalcParse_", this, arguments); }
function tcRegAcqFill_() { return lazyCall_("caseproc", "tcRegAcqFill_", this, arguments); }
function tcShareLots_() { return lazyCall_("caseproc", "tcShareLots_", this, arguments); }
function tcShareSplit_() { return lazyCall_("caseproc", "tcShareSplit_", this, arguments); }
function tcShareTxt_() { return lazyCall_("caseproc", "tcShareTxt_", this, arguments); }
function tcSheetGridKeep_() { return lazyCall_("caseproc", "tcSheetGridKeep_", this, arguments); }
function tcSheetGridText_() { return lazyCall_("caseproc", "tcSheetGridText_", this, arguments); }
function tcSheetText_() { return lazyCall_("caseproc", "tcSheetText_", this, arguments); }
function tcValuationStmtParse_() { return lazyCall_("caseproc", "tcValuationStmtParse_", this, arguments); }
function tcVisionOcr_() { return lazyCall_("caseproc", "tcVisionOcr_", this, arguments); }
function tcWorkDoc_() { return lazyCall_("caseproc", "tcWorkDoc_", this, arguments); }
function tcWorkLink_() { return lazyCall_("caseproc", "tcWorkLink_", this, arguments); }
function tcZipBlobsText_() { return lazyCall_("caseproc", "tcZipBlobsText_", this, arguments); }
function tcZipSibs_() { return lazyCall_("caseproc", "tcZipSibs_", this, arguments); }
function tcZipText_() { return lazyCall_("caseproc", "tcZipText_", this, arguments); }
function tc_docText_() { return lazyCall_("caseproc", "tc_docText_", this, arguments); }
function tc_ruleTransferFactsRaw_() { return lazyCall_("caseproc", "tc_ruleTransferFactsRaw_", this, arguments); }
function trcAnsLoad_() { return lazyCall_("caseproc", "trcAnsLoad_", this, arguments); }
function trcAnsSet_() { return lazyCall_("caseproc", "trcAnsSet_", this, arguments); }
function trcApplyAns_() { return lazyCall_("caseproc", "trcApplyAns_", this, arguments); }
function trcApply_() { return lazyCall_("caseproc", "trcApply_", this, arguments); }
function trcCause_() { return lazyCall_("caseproc", "trcCause_", this, arguments); }
function trcClassOptions_() { return lazyCall_("caseproc", "trcClassOptions_", this, arguments); }
function trcCompCands_() { return lazyCall_("caseproc", "trcCompCands_", this, arguments); }
function trcCost_() { return lazyCall_("caseproc", "trcCost_", this, arguments); }
function trcDigits_() { return lazyCall_("caseproc", "trcDigits_", this, arguments); }
function trcEngNameSame_() { return lazyCall_("caseproc", "trcEngNameSame_", this, arguments); }
function trcEngineInputsBySeller_() { return lazyCall_("caseproc", "trcEngineInputsBySeller_", this, arguments); }
function trcEngineInputs_() { return lazyCall_("caseproc", "trcEngineInputs_", this, arguments); }
function trcFromEvidence_() { return lazyCall_("caseproc", "trcFromEvidence_", this, arguments); }
function trcHouseUse_() { return lazyCall_("caseproc", "trcHouseUse_", this, arguments); }
function trcMigrate_() { return lazyCall_("caseproc", "trcMigrate_", this, arguments); }
function trcMixedHouse_() { return lazyCall_("caseproc", "trcMixedHouse_", this, arguments); }
function trcNeedScanFocus_() { return lazyCall_("caseproc", "trcNeedScanFocus_", this, arguments); }
function trcNeedsSummary_() { return lazyCall_("caseproc", "trcNeedsSummary_", this, arguments); }
function trcNeeds_() { return lazyCall_("caseproc", "trcNeeds_", this, arguments); }
function trcNum_() { return lazyCall_("caseproc", "trcNum_", this, arguments); }
function trcOfficetel_() { return lazyCall_("caseproc", "trcOfficetel_", this, arguments); }
function trcOfficialStd_() { return lazyCall_("caseproc", "trcOfficialStd_", this, arguments); }
function trcOtherCaseGiftCands_() { return lazyCall_("caseproc", "trcOtherCaseGiftCands_", this, arguments); }
function trcOutside_() { return lazyCall_("caseproc", "trcOutside_", this, arguments); }
function trcOverseasPeople_() { return lazyCall_("caseproc", "trcOverseasPeople_", this, arguments); }
function trcOverseasRes5_() { return lazyCall_("caseproc", "trcOverseasRes5_", this, arguments); }
function trcOverseas_() { return lazyCall_("caseproc", "trcOverseas_", this, arguments); }
function trcOverview_() { return lazyCall_("caseproc", "trcOverview_", this, arguments); }
function trcPad_() { return lazyCall_("caseproc", "trcPad_", this, arguments); }
function trcProvClass_() { return lazyCall_("caseproc", "trcProvClass_", this, arguments); }
function trcQuestions_() { return lazyCall_("caseproc", "trcQuestions_", this, arguments); }
function trcResYears_() { return lazyCall_("caseproc", "trcResYears_", this, arguments); }
function trcShareAssets_() { return lazyCall_("caseproc", "trcShareAssets_", this, arguments); }
function trcShareFrac_() { return lazyCall_("caseproc", "trcShareFrac_", this, arguments); }
function trcStdQuestion_() { return lazyCall_("caseproc", "trcStdQuestion_", this, arguments); }
function trcStore_() { return lazyCall_("caseproc", "trcStore_", this, arguments); }
function trcSummaryToOv_() { return lazyCall_("caseproc", "trcSummaryToOv_", this, arguments); }
// ── ⑥ 가끔 쓰는 것 대리 237개 ──
function adjAreaLookupTool_() { return lazyCall_("rare", "adjAreaLookupTool_", this, arguments); }
function caseProcAdjAreaAt_() { return lazyCall_("rare", "caseProcAdjAreaAt_", this, arguments); }
function caseProcAdjL_() { return lazyCall_("rare", "caseProcAdjL_", this, arguments); }
function caseProcAdjMatch_() { return lazyCall_("rare", "caseProcAdjMatch_", this, arguments); }
function caseProcAdjOldName_() { return lazyCall_("rare", "caseProcAdjOldName_", this, arguments); }
function caseProcAdjTok_() { return lazyCall_("rare", "caseProcAdjTok_", this, arguments); }
function consultRunQueue() { return lazyCall_("rare", "consultRunQueue", this, arguments); }
function consultSttWatch() { return lazyCall_("rare", "consultSttWatch", this, arguments); }
function consult_again_() { return lazyCall_("rare", "consult_again_", this, arguments); }
function consult_appendTr_() { return lazyCall_("rare", "consult_appendTr_", this, arguments); }
function consult_brief_() { return lazyCall_("rare", "consult_brief_", this, arguments); }
function consult_buildMd_() { return lazyCall_("rare", "consult_buildMd_", this, arguments); }
function consult_chunk_() { return lazyCall_("rare", "consult_chunk_", this, arguments); }
function consult_cleanupOld_() { return lazyCall_("rare", "consult_cleanupOld_", this, arguments); }
function consult_consent_() { return lazyCall_("rare", "consult_consent_", this, arguments); }
function consult_finish_() { return lazyCall_("rare", "consult_finish_", this, arguments); }
function consult_geminiMime_() { return lazyCall_("rare", "consult_geminiMime_", this, arguments); }
function consult_geminiUpload_() { return lazyCall_("rare", "consult_geminiUpload_", this, arguments); }
function consult_gemini_() { return lazyCall_("rare", "consult_gemini_", this, arguments); }
function consult_header_() { return lazyCall_("rare", "consult_header_", this, arguments); }
function consult_inboxFolder_() { return lazyCall_("rare", "consult_inboxFolder_", this, arguments); }
function consult_inboxList_() { return lazyCall_("rare", "consult_inboxList_", this, arguments); }
function consult_inboxMove_() { return lazyCall_("rare", "consult_inboxMove_", this, arguments); }
function consult_loadJob_() { return lazyCall_("rare", "consult_loadJob_", this, arguments); }
function consult_logToCase_() { return lazyCall_("rare", "consult_logToCase_", this, arguments); }
function consult_mdSummary_() { return lazyCall_("rare", "consult_mdSummary_", this, arguments); }
function consult_mmss_() { return lazyCall_("rare", "consult_mmss_", this, arguments); }
function consult_prependToRequest_() { return lazyCall_("rare", "consult_prependToRequest_", this, arguments); }
function consult_publicJob_() { return lazyCall_("rare", "consult_publicJob_", this, arguments); }
function consult_readTr_() { return lazyCall_("rare", "consult_readTr_", this, arguments); }
function consult_runQueue_() { return lazyCall_("rare", "consult_runQueue_", this, arguments); }
function consult_safeId_() { return lazyCall_("rare", "consult_safeId_", this, arguments); }
function consult_saveAudio_() { return lazyCall_("rare", "consult_saveAudio_", this, arguments); }
function consult_saveJob_() { return lazyCall_("rare", "consult_saveJob_", this, arguments); }
function consult_scheduleRun_() { return lazyCall_("rare", "consult_scheduleRun_", this, arguments); }
function consult_status_() { return lazyCall_("rare", "consult_status_", this, arguments); }
function consult_sttBusy_() { return lazyCall_("rare", "consult_sttBusy_", this, arguments); }
function consult_sttDone_() { return lazyCall_("rare", "consult_sttDone_", this, arguments); }
function consult_sttHold_() { return lazyCall_("rare", "consult_sttHold_", this, arguments); }
function consult_sttLen_() { return lazyCall_("rare", "consult_sttLen_", this, arguments); }
function consult_sttParts_() { return lazyCall_("rare", "consult_sttParts_", this, arguments); }
function consult_sttPush_() { return lazyCall_("rare", "consult_sttPush_", this, arguments); }
function consult_sttSeg_() { return lazyCall_("rare", "consult_sttSeg_", this, arguments); }
function consult_sttServe_() { return lazyCall_("rare", "consult_sttServe_", this, arguments); }
function consult_sttShare_() { return lazyCall_("rare", "consult_sttShare_", this, arguments); }
function consult_sttStep_() { return lazyCall_("rare", "consult_sttStep_", this, arguments); }
function consult_sttStop_() { return lazyCall_("rare", "consult_sttStop_", this, arguments); }
function consult_sttSum_() { return lazyCall_("rare", "consult_sttSum_", this, arguments); }
function consult_sttSummarize_() { return lazyCall_("rare", "consult_sttSummarize_", this, arguments); }
function consult_sttTake_() { return lazyCall_("rare", "consult_sttTake_", this, arguments); }
function consult_sttText_() { return lazyCall_("rare", "consult_sttText_", this, arguments); }
function consult_sttUrl_() { return lazyCall_("rare", "consult_sttUrl_", this, arguments); }
function consult_sttUseSave_() { return lazyCall_("rare", "consult_sttUseSave_", this, arguments); }
function consult_sttUse_() { return lazyCall_("rare", "consult_sttUse_", this, arguments); }
function consult_sttUwItem_() { return lazyCall_("rare", "consult_sttUwItem_", this, arguments); }
function consult_sttYm_() { return lazyCall_("rare", "consult_sttYm_", this, arguments); }
function consult_sumPrompt_() { return lazyCall_("rare", "consult_sumPrompt_", this, arguments); }
function consult_summarize_() { return lazyCall_("rare", "consult_summarize_", this, arguments); }
function consult_tmpFolder_() { return lazyCall_("rare", "consult_tmpFolder_", this, arguments); }
function consult_trFile_() { return lazyCall_("rare", "consult_trFile_", this, arguments); }
function consult_transcribeSeg_() { return lazyCall_("rare", "consult_transcribeSeg_", this, arguments); }
function consult_work_() { return lazyCall_("rare", "consult_work_", this, arguments); }
function consult_writeOut_() { return lazyCall_("rare", "consult_writeOut_", this, arguments); }
function formIndexLoad_() { return lazyCall_("rare", "formIndexLoad_", this, arguments); }
function formNeeds_() { return lazyCall_("rare", "formNeeds_", this, arguments); }
function hpBody_() { return lazyCall_("rare", "hpBody_", this, arguments); }
function hpBuild_() { return lazyCall_("rare", "hpBuild_", this, arguments); }
function hpEsc_() { return lazyCall_("rare", "hpEsc_", this, arguments); }
function hpIndex_() { return lazyCall_("rare", "hpIndex_", this, arguments); }
function hpInline_() { return lazyCall_("rare", "hpInline_", this, arguments); }
function hpPage_() { return lazyCall_("rare", "hpPage_", this, arguments); }
function hpParse_() { return lazyCall_("rare", "hpParse_", this, arguments); }
function hpPath_() { return lazyCall_("rare", "hpPath_", this, arguments); }
function hpPlain_() { return lazyCall_("rare", "hpPlain_", this, arguments); }
function hpShell_() { return lazyCall_("rare", "hpShell_", this, arguments); }
function hpShort_() { return lazyCall_("rare", "hpShort_", this, arguments); }
function hpSitemap_() { return lazyCall_("rare", "hpSitemap_", this, arguments); }
function hpSlug_() { return lazyCall_("rare", "hpSlug_", this, arguments); }
function hpTail_() { return lazyCall_("rare", "hpTail_", this, arguments); }
function hpUrl_() { return lazyCall_("rare", "hpUrl_", this, arguments); }
function hpWords_() { return lazyCall_("rare", "hpWords_", this, arguments); }
function hpost_() { return lazyCall_("rare", "hpost_", this, arguments); }
function hpost_checkPost_() { return lazyCall_("rare", "hpost_checkPost_", this, arguments); }
function hpost_check_() { return lazyCall_("rare", "hpost_check_", this, arguments); }
function hpost_commit_() { return lazyCall_("rare", "hpost_commit_", this, arguments); }
function hpost_file_() { return lazyCall_("rare", "hpost_file_", this, arguments); }
function hpost_folder_() { return lazyCall_("rare", "hpost_folder_", this, arguments); }
function hpost_get_() { return lazyCall_("rare", "hpost_get_", this, arguments); }
function hpost_gh_() { return lazyCall_("rare", "hpost_gh_", this, arguments); }
function hpost_guide_() { return lazyCall_("rare", "hpost_guide_", this, arguments); }
function hpost_key_() { return lazyCall_("rare", "hpost_key_", this, arguments); }
function hpost_list_() { return lazyCall_("rare", "hpost_list_", this, arguments); }
function hpost_live_() { return lazyCall_("rare", "hpost_live_", this, arguments); }
function hpost_names_() { return lazyCall_("rare", "hpost_names_", this, arguments); }
function hpost_outCheck_() { return lazyCall_("rare", "hpost_outCheck_", this, arguments); }
function hpost_outMark_() { return lazyCall_("rare", "hpost_outMark_", this, arguments); }
function hpost_outSave_() { return lazyCall_("rare", "hpost_outSave_", this, arguments); }
function hpost_outWrite_() { return lazyCall_("rare", "hpost_outWrite_", this, arguments); }
function hpost_publish_() { return lazyCall_("rare", "hpost_publish_", this, arguments); }
function hpost_save_() { return lazyCall_("rare", "hpost_save_", this, arguments); }
function hpost_site_() { return lazyCall_("rare", "hpost_site_", this, arguments); }
function hpost_text_() { return lazyCall_("rare", "hpost_text_", this, arguments); }
function hpost_today_() { return lazyCall_("rare", "hpost_today_", this, arguments); }
function hpost_unpublish_() { return lazyCall_("rare", "hpost_unpublish_", this, arguments); }
function judgeAskSync_() { return lazyCall_("rare", "judgeAskSync_", this, arguments); }
function judgeCalcCatalog_() { return lazyCall_("rare", "judgeCalcCatalog_", this, arguments); }
function judgeCalcField_() { return lazyCall_("rare", "judgeCalcField_", this, arguments); }
function judgeCatalog_() { return lazyCall_("rare", "judgeCatalog_", this, arguments); }
function judgeFieldGroup_() { return lazyCall_("rare", "judgeFieldGroup_", this, arguments); }
function judgeFieldNorm_() { return lazyCall_("rare", "judgeFieldNorm_", this, arguments); }
function judgeFieldsOf_() { return lazyCall_("rare", "judgeFieldsOf_", this, arguments); }
function judgeFnBody_() { return lazyCall_("rare", "judgeFnBody_", this, arguments); }
function judgeListApi_() { return lazyCall_("rare", "judgeListApi_", this, arguments); }
function judgePrefill_() { return lazyCall_("rare", "judgePrefill_", this, arguments); }
function nxFindJudgment_() { return lazyCall_("rare", "nxFindJudgment_", this, arguments); }
function poaAgent_() { return lazyCall_("rare", "poaAgent_", this, arguments); }
function poaBuildMd_() { return lazyCall_("rare", "poaBuildMd_", this, arguments); }
function poaClient_() { return lazyCall_("rare", "poaClient_", this, arguments); }
function poaDot_() { return lazyCall_("rare", "poaDot_", this, arguments); }
function poaFindNotice_() { return lazyCall_("rare", "poaFindNotice_", this, arguments); }
function poaMake_() { return lazyCall_("rare", "poaMake_", this, arguments); }
function poaMaskRrn_() { return lazyCall_("rare", "poaMaskRrn_", this, arguments); }
function poaNeed_() { return lazyCall_("rare", "poaNeed_", this, arguments); }
function poaNexTool_() { return lazyCall_("rare", "poaNexTool_", this, arguments); }
function poaNoticeParse_() { return lazyCall_("rare", "poaNoticeParse_", this, arguments); }
function poaSigned_() { return lazyCall_("rare", "poaSigned_", this, arguments); }
function poaStatus_() { return lazyCall_("rare", "poaStatus_", this, arguments); }
function poaSubmitted_() { return lazyCall_("rare", "poaSubmitted_", this, arguments); }
function poaToday_() { return lazyCall_("rare", "poaToday_", this, arguments); }
function poa_dispatch_() { return lazyCall_("rare", "poa_dispatch_", this, arguments); }
function taxGapBuild_() { return lazyCall_("rare", "taxGapBuild_", this, arguments); }
function taxGapFolder_() { return lazyCall_("rare", "taxGapFolder_", this, arguments); }
function taxGapFromCase_() { return lazyCall_("rare", "taxGapFromCase_", this, arguments); }
function taxGapList_() { return lazyCall_("rare", "taxGapList_", this, arguments); }
function taxGapNow_() { return lazyCall_("rare", "taxGapNow_", this, arguments); }
function taxGapParse_() { return lazyCall_("rare", "taxGapParse_", this, arguments); }
function taxGapRead_() { return lazyCall_("rare", "taxGapRead_", this, arguments); }
function taxGapSave_() { return lazyCall_("rare", "taxGapSave_", this, arguments); }
function taxGapStamp_() { return lazyCall_("rare", "taxGapStamp_", this, arguments); }
function taxGapTool_() { return lazyCall_("rare", "taxGapTool_", this, arguments); }
function taxpayerBulkFix_() { return lazyCall_("rare", "taxpayerBulkFix_", this, arguments); }
function taxretMake_() { return lazyCall_("rare", "taxretMake_", this, arguments); }
function taxret_dispatch_() { return lazyCall_("rare", "taxret_dispatch_", this, arguments); }
function topic_() { return lazyCall_("rare", "topic_", this, arguments); }
function topic_add_() { return lazyCall_("rare", "topic_add_", this, arguments); }
function topic_archive_() { return lazyCall_("rare", "topic_archive_", this, arguments); }
function topic_collect_() { return lazyCall_("rare", "topic_collect_", this, arguments); }
function topic_edit_() { return lazyCall_("rare", "topic_edit_", this, arguments); }
function topic_field_() { return lazyCall_("rare", "topic_field_", this, arguments); }
function topic_fix_() { return lazyCall_("rare", "topic_fix_", this, arguments); }
function topic_folder_() { return lazyCall_("rare", "topic_folder_", this, arguments); }
function topic_guide_() { return lazyCall_("rare", "topic_guide_", this, arguments); }
function topic_id_() { return lazyCall_("rare", "topic_id_", this, arguments); }
function topic_key_() { return lazyCall_("rare", "topic_key_", this, arguments); }
function topic_kind_() { return lazyCall_("rare", "topic_kind_", this, arguments); }
function topic_list_() { return lazyCall_("rare", "topic_list_", this, arguments); }
function topic_mark_() { return lazyCall_("rare", "topic_mark_", this, arguments); }
function topic_read_() { return lazyCall_("rare", "topic_read_", this, arguments); }
function topic_score_() { return lazyCall_("rare", "topic_score_", this, arguments); }
function topic_source_() { return lazyCall_("rare", "topic_source_", this, arguments); }
function topic_today_() { return lazyCall_("rare", "topic_today_", this, arguments); }
function topic_write_() { return lazyCall_("rare", "topic_write_", this, arguments); }
function tpfCandidates_() { return lazyCall_("rare", "tpfCandidates_", this, arguments); }
function tpfLastResult_() { return lazyCall_("rare", "tpfLastResult_", this, arguments); }
function tpfResolveOne_() { return lazyCall_("rare", "tpfResolveOne_", this, arguments); }
function tpfSave_() { return lazyCall_("rare", "tpfSave_", this, arguments); }
function txrAgent_() { return lazyCall_("rare", "txrAgent_", this, arguments); }
function txrCalcs_() { return lazyCall_("rare", "txrCalcs_", this, arguments); }
function txrCheckAmounts_() { return lazyCall_("rare", "txrCheckAmounts_", this, arguments); }
function txrFill_() { return lazyCall_("rare", "txrFill_", this, arguments); }
function txrFmt_() { return lazyCall_("rare", "txrFmt_", this, arguments); }
function txrIsForm_() { return lazyCall_("rare", "txrIsForm_", this, arguments); }
function txrMake_() { return lazyCall_("rare", "txrMake_", this, arguments); }
function txrNF_() { return lazyCall_("rare", "txrNF_", this, arguments); }
function txrNexTool_() { return lazyCall_("rare", "txrNexTool_", this, arguments); }
function txrPerson_() { return lazyCall_("rare", "txrPerson_", this, arguments); }
function txrPick_() { return lazyCall_("rare", "txrPick_", this, arguments); }
function txrRow_() { return lazyCall_("rare", "txrRow_", this, arguments); }
function txrRuns_() { return lazyCall_("rare", "txrRuns_", this, arguments); }
function txrToday_() { return lazyCall_("rare", "txrToday_", this, arguments); }
function uwAddD_() { return lazyCall_("rare", "uwAddD_", this, arguments); }
function uwCaseSum_() { return lazyCall_("rare", "uwCaseSum_", this, arguments); }
function uwCaseWeeks_() { return lazyCall_("rare", "uwCaseWeeks_", this, arguments); }
function uwCases_() { return lazyCall_("rare", "uwCases_", this, arguments); }
function uwCycle_() { return lazyCall_("rare", "uwCycle_", this, arguments); }
function uwGapD_() { return lazyCall_("rare", "uwGapD_", this, arguments); }
function uwGuideLine_() { return lazyCall_("rare", "uwGuideLine_", this, arguments); }
function uwGuide_() { return lazyCall_("rare", "uwGuide_", this, arguments); }
function uwReset_() { return lazyCall_("rare", "uwReset_", this, arguments); }
function uwSend_() { return lazyCall_("rare", "uwSend_", this, arguments); }
function uwStageNow_() { return lazyCall_("rare", "uwStageNow_", this, arguments); }
function uwStage_() { return lazyCall_("rare", "uwStage_", this, arguments); }
function uwSubLeft_() { return lazyCall_("rare", "uwSubLeft_", this, arguments); }
function uwUnits_() { return lazyCall_("rare", "uwUnits_", this, arguments); }
function uwWatchNightly_() { return lazyCall_("rare", "uwWatchNightly_", this, arguments); }
function uwWatch_() { return lazyCall_("rare", "uwWatch_", this, arguments); }
function uwWhen_() { return lazyCall_("rare", "uwWhen_", this, arguments); }
function ydkAcqJob_() { return lazyCall_("rare", "ydkAcqJob_", this, arguments); }
function ydkAddrJob_() { return lazyCall_("rare", "ydkAddrJob_", this, arguments); }
function ydkAssetBtn_() { return lazyCall_("rare", "ydkAssetBtn_", this, arguments); }
function ydkDocOk_() { return lazyCall_("rare", "ydkDocOk_", this, arguments); }
function ydkDrivePath_() { return lazyCall_("rare", "ydkDrivePath_", this, arguments); }
function ydkEditTextAt_() { return lazyCall_("rare", "ydkEditTextAt_", this, arguments); }
function ydkFilingSteps_() { return lazyCall_("rare", "ydkFilingSteps_", this, arguments); }
function ydkFindWin_() { return lazyCall_("rare", "ydkFindWin_", this, arguments); }
function ydkHtxJob_() { return lazyCall_("rare", "ydkHtxJob_", this, arguments); }
function ydkJibun_() { return lazyCall_("rare", "ydkJibun_", this, arguments); }
function ydkKindStep_() { return lazyCall_("rare", "ydkKindStep_", this, arguments); }
function ydkLinkEntry_() { return lazyCall_("rare", "ydkLinkEntry_", this, arguments); }
function ydkLinkKey_() { return lazyCall_("rare", "ydkLinkKey_", this, arguments); }
function ydkLooseMatch_() { return lazyCall_("rare", "ydkLooseMatch_", this, arguments); }
function ydkMonthEndPlus_() { return lazyCall_("rare", "ydkMonthEndPlus_", this, arguments); }
function ydkNewWins_() { return lazyCall_("rare", "ydkNewWins_", this, arguments); }
function ydkNorm_() { return lazyCall_("rare", "ydkNorm_", this, arguments); }
function ydkOpenDlg_() { return lazyCall_("rare", "ydkOpenDlg_", this, arguments); }
function ydkParseJibun_() { return lazyCall_("rare", "ydkParseJibun_", this, arguments); }
function ydkPenaltyJob_() { return lazyCall_("rare", "ydkPenaltyJob_", this, arguments); }
function ydkPlanGift_() { return lazyCall_("rare", "ydkPlanGift_", this, arguments); }
function ydkPlanInh_() { return lazyCall_("rare", "ydkPlanInh_", this, arguments); }
function ydkRemote_() { return lazyCall_("rare", "ydkRemote_", this, arguments); }
function ydkRoadKey_() { return lazyCall_("rare", "ydkRoadKey_", this, arguments); }
function ydkRun1_() { return lazyCall_("rare", "ydkRun1_", this, arguments); }
function ydkRun_() { return lazyCall_("rare", "ydkRun_", this, arguments); }
function ydkSelectJob_() { return lazyCall_("rare", "ydkSelectJob_", this, arguments); }
function ydkTodayKst_() { return lazyCall_("rare", "ydkTodayKst_", this, arguments); }
function ydkTypeCheck_() { return lazyCall_("rare", "ydkTypeCheck_", this, arguments); }
function ydk_autorun_() { return lazyCall_("rare", "ydk_autorun_", this, arguments); }
function ydk_dict_() { return lazyCall_("rare", "ydk_dict_", this, arguments); }
function ydk_dispatch_() { return lazyCall_("rare", "ydk_dispatch_", this, arguments); }
function ydk_find_() { return lazyCall_("rare", "ydk_find_", this, arguments); }
function ydk_htxUpload_() { return lazyCall_("rare", "ydk_htxUpload_", this, arguments); }
function ydk_htxVerify_() { return lazyCall_("rare", "ydk_htxVerify_", this, arguments); }
function ydk_nex_() { return lazyCall_("rare", "ydk_nex_", this, arguments); }
function ydk_plan_() { return lazyCall_("rare", "ydk_plan_", this, arguments); }
function ydk_pressApproved_() { return lazyCall_("rare", "ydk_pressApproved_", this, arguments); }
function ydk_winNone_() { return lazyCall_("rare", "ydk_winNone_", this, arguments); }
function ydk_winPick_() { return lazyCall_("rare", "ydk_winPick_", this, arguments); }
// ── ⑦ 가림 검사·제미나이에게 맡기는 법 대리 123개 ──
function freeAi_engine_() { return lazyCall_("gate", "freeAi_engine_", this, arguments); }
function freeAi_entry_() { return lazyCall_("gate", "freeAi_entry_", this, arguments); }
function freeAi_flat_() { return lazyCall_("gate", "freeAi_flat_", this, arguments); }
function freeAi_has_() { return lazyCall_("gate", "freeAi_has_", this, arguments); }
function freeAi_joText_() { return lazyCall_("gate", "freeAi_joText_", this, arguments); }
function freeAi_json_() { return lazyCall_("gate", "freeAi_json_", this, arguments); }
function freeAi_law_() { return lazyCall_("gate", "freeAi_law_", this, arguments); }
function freeAi_num_() { return lazyCall_("gate", "freeAi_num_", this, arguments); }
function freeAi_quota_() { return lazyCall_("gate", "freeAi_quota_", this, arguments); }
function freeAi_serve_() { return lazyCall_("gate", "freeAi_serve_", this, arguments); }
function freeAi_today_() { return lazyCall_("gate", "freeAi_today_", this, arguments); }
function freeBackup_() { return lazyCall_("gate", "freeBackup_", this, arguments); }
function freeBackup_on_() { return lazyCall_("gate", "freeBackup_on_", this, arguments); }
function freeBackup_stuck_() { return lazyCall_("gate", "freeBackup_stuck_", this, arguments); }
function freeCf_ask_() { return lazyCall_("gate", "freeCf_ask_", this, arguments); }
function freeCf_day_() { return lazyCall_("gate", "freeCf_day_", this, arguments); }
function freeCf_neurons_() { return lazyCall_("gate", "freeCf_neurons_", this, arguments); }
function freeCf_ready_() { return lazyCall_("gate", "freeCf_ready_", this, arguments); }
function freeCf_use_() { return lazyCall_("gate", "freeCf_use_", this, arguments); }
function freeFlow_busy_() { return lazyCall_("gate", "freeFlow_busy_", this, arguments); }
function freeFlow_read_() { return lazyCall_("gate", "freeFlow_read_", this, arguments); }
function freeFlow_sheet_() { return lazyCall_("gate", "freeFlow_sheet_", this, arguments); }
function freeGateBlur_() { return lazyCall_("gate", "freeGateBlur_", this, arguments); }
function freeGateCheck_() { return lazyCall_("gate", "freeGateCheck_", this, arguments); }
function freeGateCommon_() { return lazyCall_("gate", "freeGateCommon_", this, arguments); }
function freeGateDates_() { return lazyCall_("gate", "freeGateDates_", this, arguments); }
function freeGateEsc_() { return lazyCall_("gate", "freeGateEsc_", this, arguments); }
function freeGateFind_() { return lazyCall_("gate", "freeGateFind_", this, arguments); }
function freeGateJo_() { return lazyCall_("gate", "freeGateJo_", this, arguments); }
function freeGateLawDays_() { return lazyCall_("gate", "freeGateLawDays_", this, arguments); }
function freeGateMask_() { return lazyCall_("gate", "freeGateMask_", this, arguments); }
function freeGateNameShape_() { return lazyCall_("gate", "freeGateNameShape_", this, arguments); }
function freeGateNames_() { return lazyCall_("gate", "freeGateNames_", this, arguments); }
function freeGateNorm_() { return lazyCall_("gate", "freeGateNorm_", this, arguments); }
function freeGateNotName_() { return lazyCall_("gate", "freeGateNotName_", this, arguments); }
function freeGateNumRules_() { return lazyCall_("gate", "freeGateNumRules_", this, arguments); }
function freeGateOwn_() { return lazyCall_("gate", "freeGateOwn_", this, arguments); }
function freeGateRound_() { return lazyCall_("gate", "freeGateRound_", this, arguments); }
function freeGateTight_() { return lazyCall_("gate", "freeGateTight_", this, arguments); }
function freeGateWon_() { return lazyCall_("gate", "freeGateWon_", this, arguments); }
function freeNight_blank_() { return lazyCall_("gate", "freeNight_blank_", this, arguments); }
function freeNight_casePrompt_() { return lazyCall_("gate", "freeNight_casePrompt_", this, arguments); }
function freeNight_case_() { return lazyCall_("gate", "freeNight_case_", this, arguments); }
function freeNight_doc_() { return lazyCall_("gate", "freeNight_doc_", this, arguments); }
function freeNight_docs_() { return lazyCall_("gate", "freeNight_docs_", this, arguments); }
function freeNight_files_() { return lazyCall_("gate", "freeNight_files_", this, arguments); }
function freeNight_give_() { return lazyCall_("gate", "freeNight_give_", this, arguments); }
function freeNight_guidePrompt_() { return lazyCall_("gate", "freeNight_guidePrompt_", this, arguments); }
function freeNight_guide_() { return lazyCall_("gate", "freeNight_guide_", this, arguments); }
function freeNight_judge_() { return lazyCall_("gate", "freeNight_judge_", this, arguments); }
function freeNight_load_() { return lazyCall_("gate", "freeNight_load_", this, arguments); }
function freeNight_log_() { return lazyCall_("gate", "freeNight_log_", this, arguments); }
function freeNight_make_() { return lazyCall_("gate", "freeNight_make_", this, arguments); }
function freeNight_pick_() { return lazyCall_("gate", "freeNight_pick_", this, arguments); }
function freeNight_read_() { return lazyCall_("gate", "freeNight_read_", this, arguments); }
function freeNight_save_() { return lazyCall_("gate", "freeNight_save_", this, arguments); }
function freeNight_take_() { return lazyCall_("gate", "freeNight_take_", this, arguments); }
function freeNight_view_() { return lazyCall_("gate", "freeNight_view_", this, arguments); }
function gd_answer_() { return lazyCall_("gate", "gd_answer_", this, arguments); }
function gd_ask_() { return lazyCall_("gate", "gd_ask_", this, arguments); }
function gd_book_() { return lazyCall_("gate", "gd_book_", this, arguments); }
function gd_by_() { return lazyCall_("gate", "gd_by_", this, arguments); }
function gd_connGo_() { return lazyCall_("gate", "gd_connGo_", this, arguments); }
function gd_direct_() { return lazyCall_("gate", "gd_direct_", this, arguments); }
function gd_drop_() { return lazyCall_("gate", "gd_drop_", this, arguments); }
function gd_edit_() { return lazyCall_("gate", "gd_edit_", this, arguments); }
function gd_end_() { return lazyCall_("gate", "gd_end_", this, arguments); }
function gd_err_() { return lazyCall_("gate", "gd_err_", this, arguments); }
function gd_expire_() { return lazyCall_("gate", "gd_expire_", this, arguments); }
function gd_fill_() { return lazyCall_("gate", "gd_fill_", this, arguments); }
function gd_handOver_() { return lazyCall_("gate", "gd_handOver_", this, arguments); }
function gd_handTick_() { return lazyCall_("gate", "gd_handTick_", this, arguments); }
function gd_id_() { return lazyCall_("gate", "gd_id_", this, arguments); }
function gd_left_() { return lazyCall_("gate", "gd_left_", this, arguments); }
function gd_model_() { return lazyCall_("gate", "gd_model_", this, arguments); }
function gd_noSrc_() { return lazyCall_("gate", "gd_noSrc_", this, arguments); }
function gd_no_() { return lazyCall_("gate", "gd_no_", this, arguments); }
function gd_note_() { return lazyCall_("gate", "gd_note_", this, arguments); }
function gd_open_() { return lazyCall_("gate", "gd_open_", this, arguments); }
function gd_orderBack_() { return lazyCall_("gate", "gd_orderBack_", this, arguments); }
function gd_order_() { return lazyCall_("gate", "gd_order_", this, arguments); }
function gd_put_() { return lazyCall_("gate", "gd_put_", this, arguments); }
function gd_reviewItem_() { return lazyCall_("gate", "gd_reviewItem_", this, arguments); }
function gd_reviewSay_() { return lazyCall_("gate", "gd_reviewSay_", this, arguments); }
function gd_review_() { return lazyCall_("gate", "gd_review_", this, arguments); }
function gd_say_() { return lazyCall_("gate", "gd_say_", this, arguments); }
function gd_tell_() { return lazyCall_("gate", "gd_tell_", this, arguments); }
function gd_urgent_() { return lazyCall_("gate", "gd_urgent_", this, arguments); }
function gd_useLine_() { return lazyCall_("gate", "gd_useLine_", this, arguments); }
function geminiAsk_() { return lazyCall_("gate", "geminiAsk_", this, arguments); }
function geminiAsk_answer_() { return lazyCall_("gate", "geminiAsk_answer_", this, arguments); }
function geminiAsk_clean_() { return lazyCall_("gate", "geminiAsk_clean_", this, arguments); }
function geminiAsk_flow_() { return lazyCall_("gate", "geminiAsk_flow_", this, arguments); }
function geminiAsk_free_() { return lazyCall_("gate", "geminiAsk_free_", this, arguments); }
function geminiAsk_make_() { return lazyCall_("gate", "geminiAsk_make_", this, arguments); }
function geminiAsk_result_() { return lazyCall_("gate", "geminiAsk_result_", this, arguments); }
function gk_() { return lazyCall_("gate", "gk_", this, arguments); }
function gk_addrRe_() { return lazyCall_("gate", "gk_addrRe_", this, arguments); }
function gk_addr_() { return lazyCall_("gate", "gk_addr_", this, arguments); }
function gk_back_() { return lazyCall_("gate", "gk_back_", this, arguments); }
function gk_caseBack_() { return lazyCall_("gate", "gk_caseBack_", this, arguments); }
function gk_case_() { return lazyCall_("gate", "gk_case_", this, arguments); }
function gk_code_() { return lazyCall_("gate", "gk_code_", this, arguments); }
function gk_docs_() { return lazyCall_("gate", "gk_docs_", this, arguments); }
function gk_give_() { return lazyCall_("gate", "gk_give_", this, arguments); }
function gk_head_() { return lazyCall_("gate", "gk_head_", this, arguments); }
function gk_josa_() { return lazyCall_("gate", "gk_josa_", this, arguments); }
function gk_keyOf_() { return lazyCall_("gate", "gk_keyOf_", this, arguments); }
function gk_mask_() { return lazyCall_("gate", "gk_mask_", this, arguments); }
function gk_new_() { return lazyCall_("gate", "gk_new_", this, arguments); }
function gk_rx_() { return lazyCall_("gate", "gk_rx_", this, arguments); }
function gk_sidoOf_() { return lazyCall_("gate", "gk_sidoOf_", this, arguments); }
function gk_swap_() { return lazyCall_("gate", "gk_swap_", this, arguments); }
function gk_town_() { return lazyCall_("gate", "gk_town_", this, arguments); }
function gk_wrap_() { return lazyCall_("gate", "gk_wrap_", this, arguments); }
function gm_count_() { return lazyCall_("gate", "gm_count_", this, arguments); }
function gm_guide_() { return lazyCall_("gate", "gm_guide_", this, arguments); }
function gm_howOf_() { return lazyCall_("gate", "gm_howOf_", this, arguments); }
function gm_isLaw_() { return lazyCall_("gate", "gm_isLaw_", this, arguments); }
function gm_lawAsk_() { return lazyCall_("gate", "gm_lawAsk_", this, arguments); }
function gm_pace_() { return lazyCall_("gate", "gm_pace_", this, arguments); }
function nameWordIs_() { return lazyCall_("gate", "nameWordIs_", this, arguments); }
function nameWordPart_() { return lazyCall_("gate", "nameWordPart_", this, arguments); }
// ── ⑧ 화면·넥스가 가끔 부르는 것 대리 132개 ──
function NXF_NONE_() { return lazyCall_("desk", "NXF_NONE_", this, arguments); }
function handleLookupOfficetelPrice() { return lazyCall_("desk", "handleLookupOfficetelPrice", this, arguments); }
function ntfAsk_() { return lazyCall_("desk", "ntfAsk_", this, arguments); }
function ntfFaint_() { return lazyCall_("desk", "ntfFaint_", this, arguments); }
function ntfGrades_() { return lazyCall_("desk", "ntfGrades_", this, arguments); }
function ntfLaw_() { return lazyCall_("desk", "ntfLaw_", this, arguments); }
function ntfNoSift_() { return lazyCall_("desk", "ntfNoSift_", this, arguments); }
function ntfOne_() { return lazyCall_("desk", "ntfOne_", this, arguments); }
function ntfPull_() { return lazyCall_("desk", "ntfPull_", this, arguments); }
function ntfRank_() { return lazyCall_("desk", "ntfRank_", this, arguments); }
function ntfSafe_() { return lazyCall_("desk", "ntfSafe_", this, arguments); }
function ntfSide_() { return lazyCall_("desk", "ntfSide_", this, arguments); }
function ntfSiftOn_() { return lazyCall_("desk", "ntfSiftOn_", this, arguments); }
function ntfSift_() { return lazyCall_("desk", "ntfSift_", this, arguments); }
function ntfTitleHit_() { return lazyCall_("desk", "ntfTitleHit_", this, arguments); }
function ntfTokens_() { return lazyCall_("desk", "ntfTokens_", this, arguments); }
function ntfWords_() { return lazyCall_("desk", "ntfWords_", this, arguments); }
function ntmFile_() { return lazyCall_("desk", "ntmFile_", this, arguments); }
function ntmIndex_() { return lazyCall_("desk", "ntmIndex_", this, arguments); }
function ntmKey_() { return lazyCall_("desk", "ntmKey_", this, arguments); }
function ntmLoad_() { return lazyCall_("desk", "ntmLoad_", this, arguments); }
function ntmSplit_() { return lazyCall_("desk", "ntmSplit_", this, arguments); }
function ntmUnique_() { return lazyCall_("desk", "ntmUnique_", this, arguments); }
function ntsFindDoc_() { return lazyCall_("desk", "ntsFindDoc_", this, arguments); }
function ntsFind_() { return lazyCall_("desk", "ntsFind_", this, arguments); }
function ntsMntcHit_() { return lazyCall_("desk", "ntsMntcHit_", this, arguments); }
function ntsMntcRefresh_() { return lazyCall_("desk", "ntsMntcRefresh_", this, arguments); }
function ntsMntcText_() { return lazyCall_("desk", "ntsMntcText_", this, arguments); }
function nxfCheck_() { return lazyCall_("desk", "nxfCheck_", this, arguments); }
function nxfForms_() { return lazyCall_("desk", "nxfForms_", this, arguments); }
function nxfGate_() { return lazyCall_("desk", "nxfGate_", this, arguments); }
function nxfLeft_() { return lazyCall_("desk", "nxfLeft_", this, arguments); }
function nxfList_() { return lazyCall_("desk", "nxfList_", this, arguments); }
function nxfNexTool_() { return lazyCall_("desk", "nxfNexTool_", this, arguments); }
function nxfNorm_() { return lazyCall_("desk", "nxfNorm_", this, arguments); }
function nxfPrefillOld_() { return lazyCall_("desk", "nxfPrefillOld_", this, arguments); }
function nxfPrefill_() { return lazyCall_("desk", "nxfPrefill_", this, arguments); }
function nxfResolve_() { return lazyCall_("desk", "nxfResolve_", this, arguments); }
function nxfRestore_() { return lazyCall_("desk", "nxfRestore_", this, arguments); }
function nxfSave_() { return lazyCall_("desk", "nxfSave_", this, arguments); }
function nxfSkeleton_() { return lazyCall_("desk", "nxfSkeleton_", this, arguments); }
function nxfStripNotes_() { return lazyCall_("desk", "nxfStripNotes_", this, arguments); }
function nxfTemplate_() { return lazyCall_("desk", "nxfTemplate_", this, arguments); }
function nxfUnmask_() { return lazyCall_("desk", "nxfUnmask_", this, arguments); }
function nxfcCase_() { return lazyCall_("desk", "nxfcCase_", this, arguments); }
function nxfcMark_() { return lazyCall_("desk", "nxfcMark_", this, arguments); }
function nxfcMarks_() { return lazyCall_("desk", "nxfcMarks_", this, arguments); }
function nxfcProps_() { return lazyCall_("desk", "nxfcProps_", this, arguments); }
function nxfcStatus_() { return lazyCall_("desk", "nxfcStatus_", this, arguments); }
function nxfc_() { return lazyCall_("desk", "nxfc_", this, arguments); }
function ofcpFileId_() { return lazyCall_("desk", "ofcpFileId_", this, arguments); }
function ofcpNorm_() { return lazyCall_("desk", "ofcpNorm_", this, arguments); }
function ofcpPickYear_() { return lazyCall_("desk", "ofcpPickYear_", this, arguments); }
function ofcpSidoList_() { return lazyCall_("desk", "ofcpSidoList_", this, arguments); }
function ofcpYearFolders_() { return lazyCall_("desk", "ofcpYearFolders_", this, arguments); }
function receiptSms_auth_() { return lazyCall_("desk", "receiptSms_auth_", this, arguments); }
function receiptSms_caseInfo_() { return lazyCall_("desk", "receiptSms_caseInfo_", this, arguments); }
function receiptSms_checkFile_() { return lazyCall_("desk", "receiptSms_checkFile_", this, arguments); }
function receiptSms_ctx_() { return lazyCall_("desk", "receiptSms_ctx_", this, arguments); }
function receiptSms_doPost_() { return lazyCall_("desk", "receiptSms_doPost_", this, arguments); }
function receiptSms_findPhones_() { return lazyCall_("desk", "receiptSms_findPhones_", this, arguments); }
function receiptSms_fmtPhone_() { return lazyCall_("desk", "receiptSms_fmtPhone_", this, arguments); }
function receiptSms_list_() { return lazyCall_("desk", "receiptSms_list_", this, arguments); }
function receiptSms_memoLoad_() { return lazyCall_("desk", "receiptSms_memoLoad_", this, arguments); }
function receiptSms_memoSave_() { return lazyCall_("desk", "receiptSms_memoSave_", this, arguments); }
function receiptSms_nameOf_() { return lazyCall_("desk", "receiptSms_nameOf_", this, arguments); }
function receiptSms_placeOfFolder_() { return lazyCall_("desk", "receiptSms_placeOfFolder_", this, arguments); }
function receiptSms_place_() { return lazyCall_("desk", "receiptSms_place_", this, arguments); }
function receiptSms_prepare_() { return lazyCall_("desk", "receiptSms_prepare_", this, arguments); }
function receiptSms_readView_() { return lazyCall_("desk", "receiptSms_readView_", this, arguments); }
function receiptSms_read_() { return lazyCall_("desk", "receiptSms_read_", this, arguments); }
function receiptSms_savePhone_() { return lazyCall_("desk", "receiptSms_savePhone_", this, arguments); }
function receiptSms_sendMms_() { return lazyCall_("desk", "receiptSms_sendMms_", this, arguments); }
function receiptSms_sendTest_() { return lazyCall_("desk", "receiptSms_sendTest_", this, arguments); }
function receiptSms_send_() { return lazyCall_("desk", "receiptSms_send_", this, arguments); }
function receiptSms_when_() { return lazyCall_("desk", "receiptSms_when_", this, arguments); }
function sfAgentRrnMasked_() { return lazyCall_("desk", "sfAgentRrnMasked_", this, arguments); }
function sfAgentRrnSave_() { return lazyCall_("desk", "sfAgentRrnSave_", this, arguments); }
function sfAgentRrn_() { return lazyCall_("desk", "sfAgentRrn_", this, arguments); }
function sfCalAdd_() { return lazyCall_("desk", "sfCalAdd_", this, arguments); }
function sfCalDelete_() { return lazyCall_("desk", "sfCalDelete_", this, arguments); }
function sfCalTimes_() { return lazyCall_("desk", "sfCalTimes_", this, arguments); }
function sfCalUpdate_() { return lazyCall_("desk", "sfCalUpdate_", this, arguments); }
function sfClassify_() { return lazyCall_("desk", "sfClassify_", this, arguments); }
function sfCopyItem_() { return lazyCall_("desk", "sfCopyItem_", this, arguments); }
function sfDot_() { return lazyCall_("desk", "sfDot_", this, arguments); }
function sfExtLog_() { return lazyCall_("desk", "sfExtLog_", this, arguments); }
function sfExtStats_() { return lazyCall_("desk", "sfExtStats_", this, arguments); }
function sfFieldKo_() { return lazyCall_("desk", "sfFieldKo_", this, arguments); }
function sfFill_() { return lazyCall_("desk", "sfFill_", this, arguments); }
function sfFpCaseOut_() { return lazyCall_("desk", "sfFpCaseOut_", this, arguments); }
function sfFpCases_() { return lazyCall_("desk", "sfFpCases_", this, arguments); }
function sfFpChain_() { return lazyCall_("desk", "sfFpChain_", this, arguments); }
function sfFpDest_() { return lazyCall_("desk", "sfFpDest_", this, arguments); }
function sfFpFreeName_() { return lazyCall_("desk", "sfFpFreeName_", this, arguments); }
function sfFpGet_() { return lazyCall_("desk", "sfFpGet_", this, arguments); }
function sfFpInfo_() { return lazyCall_("desk", "sfFpInfo_", this, arguments); }
function sfFpJournal_() { return lazyCall_("desk", "sfFpJournal_", this, arguments); }
function sfFpLog_() { return lazyCall_("desk", "sfFpLog_", this, arguments); }
function sfFpMove_() { return lazyCall_("desk", "sfFpMove_", this, arguments); }
function sfFpNames_() { return lazyCall_("desk", "sfFpNames_", this, arguments); }
function sfFpRootId_() { return lazyCall_("desk", "sfFpRootId_", this, arguments); }
function sfFpSubFolder_() { return lazyCall_("desk", "sfFpSubFolder_", this, arguments); }
function sfFpSubs_() { return lazyCall_("desk", "sfFpSubs_", this, arguments); }
function sfFpSystem_() { return lazyCall_("desk", "sfFpSystem_", this, arguments); }
function sfFpText_() { return lazyCall_("desk", "sfFpText_", this, arguments); }
function sfFpUndo_() { return lazyCall_("desk", "sfFpUndo_", this, arguments); }
function sfMailGet_() { return lazyCall_("desk", "sfMailGet_", this, arguments); }
function sfMailSave_() { return lazyCall_("desk", "sfMailSave_", this, arguments); }
function sfMailSuggestCases_() { return lazyCall_("desk", "sfMailSuggestCases_", this, arguments); }
function sfMimeOf_() { return lazyCall_("desk", "sfMimeOf_", this, arguments); }
function sfNum_() { return lazyCall_("desk", "sfNum_", this, arguments); }
function sfRow_() { return lazyCall_("desk", "sfRow_", this, arguments); }
function sfSources_() { return lazyCall_("desk", "sfSources_", this, arguments); }
function sfSplitKey_() { return lazyCall_("desk", "sfSplitKey_", this, arguments); }
function sfToday_() { return lazyCall_("desk", "sfToday_", this, arguments); }
function sfUnzipToFolder_() { return lazyCall_("desk", "sfUnzipToFolder_", this, arguments); }
function sfValue_() { return lazyCall_("desk", "sfValue_", this, arguments); }
function sf_dispatch_() { return lazyCall_("desk", "sf_dispatch_", this, arguments); }
function sform_dispatch_() { return lazyCall_("desk", "sform_dispatch_", this, arguments); }
function sysAdminBeforeSave_() { return lazyCall_("desk", "sysAdminBeforeSave_", this, arguments); }
function sysAdminClaudeRuleTier_() { return lazyCall_("desk", "sysAdminClaudeRuleTier_", this, arguments); }
function sysAdminClaudeRuleUse_() { return lazyCall_("desk", "sysAdminClaudeRuleUse_", this, arguments); }
function sysAdminFileInfo_() { return lazyCall_("desk", "sysAdminFileInfo_", this, arguments); }
function sysAdminFolderLabel_() { return lazyCall_("desk", "sysAdminFolderLabel_", this, arguments); }
function sysAdminKindOf_() { return lazyCall_("desk", "sysAdminKindOf_", this, arguments); }
function sysAdminList_() { return lazyCall_("desk", "sysAdminList_", this, arguments); }
function sysAdminNewBm_() { return lazyCall_("desk", "sysAdminNewBm_", this, arguments); }
function sysAdminOrgGet_() { return lazyCall_("desk", "sysAdminOrgGet_", this, arguments); }
function taxOfficeFromAddress_() { return lazyCall_("desk", "taxOfficeFromAddress_", this, arguments); }
function taxOfficeSplitAddr_() { return lazyCall_("desk", "taxOfficeSplitAddr_", this, arguments); }
function taxOffice_lookup_() { return lazyCall_("desk", "taxOffice_lookup_", this, arguments); }
// ── ⑨ 사건 장부 대리 203개 ──
function caseFlowEvidence_() { return lazyCall_("ledger", "caseFlowEvidence_", this, arguments); }
function caseFlowRound_() { return lazyCall_("ledger", "caseFlowRound_", this, arguments); }
function ledgerAdjFill_() { return lazyCall_("ledger", "ledgerAdjFill_", this, arguments); }
function ledgerAdvBrief_() { return lazyCall_("ledger", "ledgerAdvBrief_", this, arguments); }
function ledgerAdvByObject_() { return lazyCall_("ledger", "ledgerAdvByObject_", this, arguments); }
function ledgerAdvFacts_() { return lazyCall_("ledger", "ledgerAdvFacts_", this, arguments); }
function ledgerAdvGaps_() { return lazyCall_("ledger", "ledgerAdvGaps_", this, arguments); }
function ledgerAdvList_() { return lazyCall_("ledger", "ledgerAdvList_", this, arguments); }
function ledgerAdvPut_() { return lazyCall_("ledger", "ledgerAdvPut_", this, arguments); }
function ledgerAliasRow_() { return lazyCall_("ledger", "ledgerAliasRow_", this, arguments); }
function ledgerAnsRead_() { return lazyCall_("ledger", "ledgerAnsRead_", this, arguments); }
function ledgerAnsSrcText_() { return lazyCall_("ledger", "ledgerAnsSrcText_", this, arguments); }
function ledgerAnsWrite_() { return lazyCall_("ledger", "ledgerAnsWrite_", this, arguments); }
function ledgerApi_() { return lazyCall_("ledger", "ledgerApi_", this, arguments); }
function ledgerApplyClass_() { return lazyCall_("ledger", "ledgerApplyClass_", this, arguments); }
function ledgerAskInner_() { return lazyCall_("ledger", "ledgerAskInner_", this, arguments); }
function ledgerAsk_() { return lazyCall_("ledger", "ledgerAsk_", this, arguments); }
function ledgerAssetDrop_() { return lazyCall_("ledger", "ledgerAssetDrop_", this, arguments); }
function ledgerAssetGone_() { return lazyCall_("ledger", "ledgerAssetGone_", this, arguments); }
function ledgerAssetRows_() { return lazyCall_("ledger", "ledgerAssetRows_", this, arguments); }
function ledgerBatch_() { return lazyCall_("ledger", "ledgerBatch_", this, arguments); }
function ledgerBlurAnswer_() { return lazyCall_("ledger", "ledgerBlurAnswer_", this, arguments); }
function ledgerBlurAsk_() { return lazyCall_("ledger", "ledgerBlurAsk_", this, arguments); }
function ledgerBlurClose_() { return lazyCall_("ledger", "ledgerBlurClose_", this, arguments); }
function ledgerBlurFind_() { return lazyCall_("ledger", "ledgerBlurFind_", this, arguments); }
function ledgerBlurOff_() { return lazyCall_("ledger", "ledgerBlurOff_", this, arguments); }
function ledgerBlurPic_() { return lazyCall_("ledger", "ledgerBlurPic_", this, arguments); }
function ledgerBlurPick_() { return lazyCall_("ledger", "ledgerBlurPick_", this, arguments); }
function ledgerBlurPut_() { return lazyCall_("ledger", "ledgerBlurPut_", this, arguments); }
function ledgerBlurSpans_() { return lazyCall_("ledger", "ledgerBlurSpans_", this, arguments); }
function ledgerBlurTargets_() { return lazyCall_("ledger", "ledgerBlurTargets_", this, arguments); }
function ledgerCalcGiftInh_() { return lazyCall_("ledger", "ledgerCalcGiftInh_", this, arguments); }
function ledgerCalcRun_() { return lazyCall_("ledger", "ledgerCalcRun_", this, arguments); }
function ledgerCalcState_() { return lazyCall_("ledger", "ledgerCalcState_", this, arguments); }
function ledgerChainPut_() { return lazyCall_("ledger", "ledgerChainPut_", this, arguments); }
function ledgerCloseAllOpen_() { return lazyCall_("ledger", "ledgerCloseAllOpen_", this, arguments); }
function ledgerCloseByLabel_() { return lazyCall_("ledger", "ledgerCloseByLabel_", this, arguments); }
function ledgerCompare_() { return lazyCall_("ledger", "ledgerCompare_", this, arguments); }
function ledgerCutKeys_() { return lazyCall_("ledger", "ledgerCutKeys_", this, arguments); }
function ledgerDecide_() { return lazyCall_("ledger", "ledgerDecide_", this, arguments); }
function ledgerDocGone_() { return lazyCall_("ledger", "ledgerDocGone_", this, arguments); }
function ledgerDocGuess_() { return lazyCall_("ledger", "ledgerDocGuess_", this, arguments); }
function ledgerDocNamed_() { return lazyCall_("ledger", "ledgerDocNamed_", this, arguments); }
function ledgerDocRoles_() { return lazyCall_("ledger", "ledgerDocRoles_", this, arguments); }
function ledgerDocUse_() { return lazyCall_("ledger", "ledgerDocUse_", this, arguments); }
function ledgerEmpty_() { return lazyCall_("ledger", "ledgerEmpty_", this, arguments); }
function ledgerEnumGuess_() { return lazyCall_("ledger", "ledgerEnumGuess_", this, arguments); }
function ledgerEnumOf_() { return lazyCall_("ledger", "ledgerEnumOf_", this, arguments); }
function ledgerEstimate_() { return lazyCall_("ledger", "ledgerEstimate_", this, arguments); }
function ledgerEvKey_() { return lazyCall_("ledger", "ledgerEvKey_", this, arguments); }
function ledgerEvOwner_() { return lazyCall_("ledger", "ledgerEvOwner_", this, arguments); }
function ledgerEvProposeFromAsk_() { return lazyCall_("ledger", "ledgerEvProposeFromAsk_", this, arguments); }
function ledgerEvPutInner_() { return lazyCall_("ledger", "ledgerEvPutInner_", this, arguments); }
function ledgerEvToolHas_() { return lazyCall_("ledger", "ledgerEvToolHas_", this, arguments); }
function ledgerEvVal_() { return lazyCall_("ledger", "ledgerEvVal_", this, arguments); }
function ledgerEvWhere_() { return lazyCall_("ledger", "ledgerEvWhere_", this, arguments); }
function ledgerFile_() { return lazyCall_("ledger", "ledgerFile_", this, arguments); }
function ledgerFilledPath_() { return lazyCall_("ledger", "ledgerFilledPath_", this, arguments); }
function ledgerFinUnsure_() { return lazyCall_("ledger", "ledgerFinUnsure_", this, arguments); }
function ledgerFindOpenPath_() { return lazyCall_("ledger", "ledgerFindOpenPath_", this, arguments); }
function ledgerFixHistMigrate_() { return lazyCall_("ledger", "ledgerFixHistMigrate_", this, arguments); }
function ledgerFixHist_() { return lazyCall_("ledger", "ledgerFixHist_", this, arguments); }
function ledgerFixPath_() { return lazyCall_("ledger", "ledgerFixPath_", this, arguments); }
function ledgerFlowAdoptInner_() { return lazyCall_("ledger", "ledgerFlowAdoptInner_", this, arguments); }
function ledgerFlowBrief_() { return lazyCall_("ledger", "ledgerFlowBrief_", this, arguments); }
function ledgerFlowDiff_() { return lazyCall_("ledger", "ledgerFlowDiff_", this, arguments); }
function ledgerFlowKind_() { return lazyCall_("ledger", "ledgerFlowKind_", this, arguments); }
function ledgerFlowRows_() { return lazyCall_("ledger", "ledgerFlowRows_", this, arguments); }
function ledgerFlowSnap_() { return lazyCall_("ledger", "ledgerFlowSnap_", this, arguments); }
function ledgerFlowView_() { return lazyCall_("ledger", "ledgerFlowView_", this, arguments); }
function ledgerFolder_() { return lazyCall_("ledger", "ledgerFolder_", this, arguments); }
function ledgerFromCaseWrite_() { return lazyCall_("ledger", "ledgerFromCaseWrite_", this, arguments); }
function ledgerFromGas_() { return lazyCall_("ledger", "ledgerFromGas_", this, arguments); }
function ledgerFromGiftInh_() { return lazyCall_("ledger", "ledgerFromGiftInh_", this, arguments); }
function ledgerGiftFilledRead_() { return lazyCall_("ledger", "ledgerGiftFilledRead_", this, arguments); }
function ledgerGiftFilledWrite_() { return lazyCall_("ledger", "ledgerGiftFilledWrite_", this, arguments); }
function ledgerGiftFromOvEdit_() { return lazyCall_("ledger", "ledgerGiftFromOvEdit_", this, arguments); }
function ledgerGiftInput_() { return lazyCall_("ledger", "ledgerGiftInput_", this, arguments); }
function ledgerGiftKind_() { return lazyCall_("ledger", "ledgerGiftKind_", this, arguments); }
function ledgerGiftOvSync_() { return lazyCall_("ledger", "ledgerGiftOvSync_", this, arguments); }
function ledgerGoneFilter_() { return lazyCall_("ledger", "ledgerGoneFilter_", this, arguments); }
function ledgerGoneSame_() { return lazyCall_("ledger", "ledgerGoneSame_", this, arguments); }
function ledgerHeirs_() { return lazyCall_("ledger", "ledgerHeirs_", this, arguments); }
function ledgerHistTrim_() { return lazyCall_("ledger", "ledgerHistTrim_", this, arguments); }
function ledgerHypAdd_() { return lazyCall_("ledger", "ledgerHypAdd_", this, arguments); }
function ledgerHypClaims_() { return lazyCall_("ledger", "ledgerHypClaims_", this, arguments); }
function ledgerHypMapFor_() { return lazyCall_("ledger", "ledgerHypMapFor_", this, arguments); }
function ledgerHypMap_() { return lazyCall_("ledger", "ledgerHypMap_", this, arguments); }
function ledgerHypPut_() { return lazyCall_("ledger", "ledgerHypPut_", this, arguments); }
function ledgerHypVsCalcInner_() { return lazyCall_("ledger", "ledgerHypVsCalcInner_", this, arguments); }
function ledgerImportLegacy_() { return lazyCall_("ledger", "ledgerImportLegacy_", this, arguments); }
function ledgerInhInput_() { return lazyCall_("ledger", "ledgerInhInput_", this, arguments); }
function ledgerInqStatus_() { return lazyCall_("ledger", "ledgerInqStatus_", this, arguments); }
function ledgerJudgeEvWant_() { return lazyCall_("ledger", "ledgerJudgeEvWant_", this, arguments); }
function ledgerJudgeInput_() { return lazyCall_("ledger", "ledgerJudgeInput_", this, arguments); }
function ledgerJudgeLabel_() { return lazyCall_("ledger", "ledgerJudgeLabel_", this, arguments); }
function ledgerJudgeRun_() { return lazyCall_("ledger", "ledgerJudgeRun_", this, arguments); }
function ledgerKbAdopt_() { return lazyCall_("ledger", "ledgerKbAdopt_", this, arguments); }
function ledgerKbBuild_() { return lazyCall_("ledger", "ledgerKbBuild_", this, arguments); }
function ledgerKbDiff_() { return lazyCall_("ledger", "ledgerKbDiff_", this, arguments); }
function ledgerKbFactId_() { return lazyCall_("ledger", "ledgerKbFactId_", this, arguments); }
function ledgerKbFacts_() { return lazyCall_("ledger", "ledgerKbFacts_", this, arguments); }
function ledgerKbFilesSave_() { return lazyCall_("ledger", "ledgerKbFilesSave_", this, arguments); }
function ledgerKbFind_() { return lazyCall_("ledger", "ledgerKbFind_", this, arguments); }
function ledgerKbGroups_() { return lazyCall_("ledger", "ledgerKbGroups_", this, arguments); }
function ledgerKbLink_() { return lazyCall_("ledger", "ledgerKbLink_", this, arguments); }
function ledgerKbLiveLinks_() { return lazyCall_("ledger", "ledgerKbLiveLinks_", this, arguments); }
function ledgerKbLoad_() { return lazyCall_("ledger", "ledgerKbLoad_", this, arguments); }
function ledgerKbNear_() { return lazyCall_("ledger", "ledgerKbNear_", this, arguments); }
function ledgerKbNorm_() { return lazyCall_("ledger", "ledgerKbNorm_", this, arguments); }
function ledgerKbOfferInner_() { return lazyCall_("ledger", "ledgerKbOfferInner_", this, arguments); }
function ledgerKbOffer_() { return lazyCall_("ledger", "ledgerKbOffer_", this, arguments); }
function ledgerKbOldFile_() { return lazyCall_("ledger", "ledgerKbOldFile_", this, arguments); }
function ledgerKbPut_() { return lazyCall_("ledger", "ledgerKbPut_", this, arguments); }
function ledgerKbRelink_() { return lazyCall_("ledger", "ledgerKbRelink_", this, arguments); }
function ledgerKbSave_() { return lazyCall_("ledger", "ledgerKbSave_", this, arguments); }
function ledgerKbSeen_() { return lazyCall_("ledger", "ledgerKbSeen_", this, arguments); }
function ledgerKbSum_() { return lazyCall_("ledger", "ledgerKbSum_", this, arguments); }
function ledgerKbView_() { return lazyCall_("ledger", "ledgerKbView_", this, arguments); }
function ledgerKeptEstimate_() { return lazyCall_("ledger", "ledgerKeptEstimate_", this, arguments); }
function ledgerKrw_() { return lazyCall_("ledger", "ledgerKrw_", this, arguments); }
function ledgerLabel_() { return lazyCall_("ledger", "ledgerLabel_", this, arguments); }
function ledgerLayerSetInner_() { return lazyCall_("ledger", "ledgerLayerSetInner_", this, arguments); }
function ledgerLoadForWrite_() { return lazyCall_("ledger", "ledgerLoadForWrite_", this, arguments); }
function ledgerLoad_() { return lazyCall_("ledger", "ledgerLoad_", this, arguments); }
function ledgerLogTo_() { return lazyCall_("ledger", "ledgerLogTo_", this, arguments); }
function ledgerLookupTargets_() { return lazyCall_("ledger", "ledgerLookupTargets_", this, arguments); }
function ledgerLookup_() { return lazyCall_("ledger", "ledgerLookup_", this, arguments); }
function ledgerMapRead_() { return lazyCall_("ledger", "ledgerMapRead_", this, arguments); }
function ledgerMapWrite_() { return lazyCall_("ledger", "ledgerMapWrite_", this, arguments); }
function ledgerMomentKeys_() { return lazyCall_("ledger", "ledgerMomentKeys_", this, arguments); }
function ledgerMutate_() { return lazyCall_("ledger", "ledgerMutate_", this, arguments); }
function ledgerNexBrief_() { return lazyCall_("ledger", "ledgerNexBrief_", this, arguments); }
function ledgerNexGate_() { return lazyCall_("ledger", "ledgerNexGate_", this, arguments); }
function ledgerNexOff_() { return lazyCall_("ledger", "ledgerNexOff_", this, arguments); }
function ledgerNexSetBasis_() { return lazyCall_("ledger", "ledgerNexSetBasis_", this, arguments); }
function ledgerNexSkip_() { return lazyCall_("ledger", "ledgerNexSkip_", this, arguments); }
function ledgerNexTurnCount_() { return lazyCall_("ledger", "ledgerNexTurnCount_", this, arguments); }
function ledgerNormCmp_() { return lazyCall_("ledger", "ledgerNormCmp_", this, arguments); }
function ledgerNorm_() { return lazyCall_("ledger", "ledgerNorm_", this, arguments); }
function ledgerObjAddrKey_() { return lazyCall_("ledger", "ledgerObjAddrKey_", this, arguments); }
function ledgerObjDrop_() { return lazyCall_("ledger", "ledgerObjDrop_", this, arguments); }
function ledgerObjEnumTrim_() { return lazyCall_("ledger", "ledgerObjEnumTrim_", this, arguments); }
function ledgerObjEvWant_() { return lazyCall_("ledger", "ledgerObjEvWant_", this, arguments); }
function ledgerObjHouseGuess_() { return lazyCall_("ledger", "ledgerObjHouseGuess_", this, arguments); }
function ledgerObjKind_() { return lazyCall_("ledger", "ledgerObjKind_", this, arguments); }
function ledgerObjList_() { return lazyCall_("ledger", "ledgerObjList_", this, arguments); }
function ledgerObjOut_() { return lazyCall_("ledger", "ledgerObjOut_", this, arguments); }
function ledgerObjScan_() { return lazyCall_("ledger", "ledgerObjScan_", this, arguments); }
function ledgerObjSell_() { return lazyCall_("ledger", "ledgerObjSell_", this, arguments); }
function ledgerObjSet_() { return lazyCall_("ledger", "ledgerObjSet_", this, arguments); }
function ledgerObjState_() { return lazyCall_("ledger", "ledgerObjState_", this, arguments); }
function ledgerObjSyncInner_() { return lazyCall_("ledger", "ledgerObjSyncInner_", this, arguments); }
function ledgerObjSync_() { return lazyCall_("ledger", "ledgerObjSync_", this, arguments); }
function ledgerObjText_() { return lazyCall_("ledger", "ledgerObjText_", this, arguments); }
function ledgerOrphanTrash_() { return lazyCall_("ledger", "ledgerOrphanTrash_", this, arguments); }
function ledgerOvFromHypInner_() { return lazyCall_("ledger", "ledgerOvFromHypInner_", this, arguments); }
function ledgerOvLabel_() { return lazyCall_("ledger", "ledgerOvLabel_", this, arguments); }
function ledgerOvOwned_() { return lazyCall_("ledger", "ledgerOvOwned_", this, arguments); }
function ledgerOverlayState_() { return lazyCall_("ledger", "ledgerOverlayState_", this, arguments); }
function ledgerPathSort_() { return lazyCall_("ledger", "ledgerPathSort_", this, arguments); }
function ledgerPathTax_() { return lazyCall_("ledger", "ledgerPathTax_", this, arguments); }
function ledgerPathToTarget_() { return lazyCall_("ledger", "ledgerPathToTarget_", this, arguments); }
function ledgerPubKey_() { return lazyCall_("ledger", "ledgerPubKey_", this, arguments); }
function ledgerPubPut_() { return lazyCall_("ledger", "ledgerPubPut_", this, arguments); }
function ledgerPubRows_() { return lazyCall_("ledger", "ledgerPubRows_", this, arguments); }
function ledgerPubSlim_() { return lazyCall_("ledger", "ledgerPubSlim_", this, arguments); }
function ledgerQAutoTurn_() { return lazyCall_("ledger", "ledgerQAutoTurn_", this, arguments); }
function ledgerQBack_() { return lazyCall_("ledger", "ledgerQBack_", this, arguments); }
function ledgerQGroup_() { return lazyCall_("ledger", "ledgerQGroup_", this, arguments); }
function ledgerQOpenState_() { return lazyCall_("ledger", "ledgerQOpenState_", this, arguments); }
function ledgerQPath_() { return lazyCall_("ledger", "ledgerQPath_", this, arguments); }
function ledgerQRead_() { return lazyCall_("ledger", "ledgerQRead_", this, arguments); }
function ledgerQTurnOf_() { return lazyCall_("ledger", "ledgerQTurnOf_", this, arguments); }
function ledgerQWrite0_() { return lazyCall_("ledger", "ledgerQWrite0_", this, arguments); }
function ledgerQWrite_() { return lazyCall_("ledger", "ledgerQWrite_", this, arguments); }
function ledgerQuestions_() { return lazyCall_("ledger", "ledgerQuestions_", this, arguments); }
function ledgerRefResolver_() { return lazyCall_("ledger", "ledgerRefResolver_", this, arguments); }
function ledgerReportCheck_() { return lazyCall_("ledger", "ledgerReportCheck_", this, arguments); }
function ledgerReviewNotes_() { return lazyCall_("ledger", "ledgerReviewNotes_", this, arguments); }
function ledgerRowOut_() { return lazyCall_("ledger", "ledgerRowOut_", this, arguments); }
function ledgerRows_() { return lazyCall_("ledger", "ledgerRows_", this, arguments); }
function ledgerSame_() { return lazyCall_("ledger", "ledgerSame_", this, arguments); }
function ledgerSetInner_() { return lazyCall_("ledger", "ledgerSetInner_", this, arguments); }
function ledgerSetPrep_() { return lazyCall_("ledger", "ledgerSetPrep_", this, arguments); }
function ledgerSet_() { return lazyCall_("ledger", "ledgerSet_", this, arguments); }
function ledgerShiftKeys_() { return lazyCall_("ledger", "ledgerShiftKeys_", this, arguments); }
function ledgerSpotFind_() { return lazyCall_("ledger", "ledgerSpotFind_", this, arguments); }
function ledgerSpotItems_() { return lazyCall_("ledger", "ledgerSpotItems_", this, arguments); }
function ledgerSpots_() { return lazyCall_("ledger", "ledgerSpots_", this, arguments); }
function ledgerSummary_() { return lazyCall_("ledger", "ledgerSummary_", this, arguments); }
function ledgerTargetPath_() { return lazyCall_("ledger", "ledgerTargetPath_", this, arguments); }
function ledgerTaxCode_() { return lazyCall_("ledger", "ledgerTaxCode_", this, arguments); }
function ledgerTaxesSet_() { return lazyCall_("ledger", "ledgerTaxesSet_", this, arguments); }
function ledgerTaxes_() { return lazyCall_("ledger", "ledgerTaxes_", this, arguments); }
function ledgerToolCard_() { return lazyCall_("ledger", "ledgerToolCard_", this, arguments); }
function ledgerToolFile_() { return lazyCall_("ledger", "ledgerToolFile_", this, arguments); }
function ledgerToolLogPut_() { return lazyCall_("ledger", "ledgerToolLogPut_", this, arguments); }
function ledgerToolLogRead_() { return lazyCall_("ledger", "ledgerToolLogRead_", this, arguments); }
function ledgerToolRun_() { return lazyCall_("ledger", "ledgerToolRun_", this, arguments); }
function ledgerUndo_() { return lazyCall_("ledger", "ledgerUndo_", this, arguments); }
function ledgerValueText_() { return lazyCall_("ledger", "ledgerValueText_", this, arguments); }
function ledgerView_() { return lazyCall_("ledger", "ledgerView_", this, arguments); }
// ── ⑩ 넥스 대화·사건 지휘 대리 65개 ──
function buildContextSystemPrompt() { return lazyCall_("nex", "buildContextSystemPrompt", this, arguments); }
function callClaude() { return lazyCall_("nex", "callClaude", this, arguments); }
function caseProcAiAdjSpot_() { return lazyCall_("nex", "caseProcAiAdjSpot_", this, arguments); }
function caseProcAiArr_() { return lazyCall_("nex", "caseProcAiArr_", this, arguments); }
function caseProcAiAttachSave_() { return lazyCall_("nex", "caseProcAiAttachSave_", this, arguments); }
function caseProcAiAxis_() { return lazyCall_("nex", "caseProcAiAxis_", this, arguments); }
function caseProcAiBgPrinciples_() { return lazyCall_("nex", "caseProcAiBgPrinciples_", this, arguments); }
function caseProcAiCacheMark_() { return lazyCall_("nex", "caseProcAiCacheMark_", this, arguments); }
function caseProcAiCall_() { return lazyCall_("nex", "caseProcAiCall_", this, arguments); }
function caseProcAiCheckBasis_() { return lazyCall_("nex", "caseProcAiCheckBasis_", this, arguments); }
function caseProcAiCtxKey_() { return lazyCall_("nex", "caseProcAiCtxKey_", this, arguments); }
function caseProcAiCtxLoad_() { return lazyCall_("nex", "caseProcAiCtxLoad_", this, arguments); }
function caseProcAiCtxSave_() { return lazyCall_("nex", "caseProcAiCtxSave_", this, arguments); }
function caseProcAiCut_() { return lazyCall_("nex", "caseProcAiCut_", this, arguments); }
function caseProcAiDocFind_() { return lazyCall_("nex", "caseProcAiDocFind_", this, arguments); }
function caseProcAiDocKind_() { return lazyCall_("nex", "caseProcAiDocKind_", this, arguments); }
function caseProcAiExec_() { return lazyCall_("nex", "caseProcAiExec_", this, arguments); }
function caseProcAiFactMap_() { return lazyCall_("nex", "caseProcAiFactMap_", this, arguments); }
function caseProcAiFactTool_() { return lazyCall_("nex", "caseProcAiFactTool_", this, arguments); }
function caseProcAiFilled_() { return lazyCall_("nex", "caseProcAiFilled_", this, arguments); }
function caseProcAiFindFile_() { return lazyCall_("nex", "caseProcAiFindFile_", this, arguments); }
function caseProcAiGapRefind_() { return lazyCall_("nex", "caseProcAiGapRefind_", this, arguments); }
function caseProcAiHasWhole_() { return lazyCall_("nex", "caseProcAiHasWhole_", this, arguments); }
function caseProcAiIsRefHead_() { return lazyCall_("nex", "caseProcAiIsRefHead_", this, arguments); }
function caseProcAiLawText_() { return lazyCall_("nex", "caseProcAiLawText_", this, arguments); }
function caseProcAiLaw_() { return lazyCall_("nex", "caseProcAiLaw_", this, arguments); }
function caseProcAiLiveExec_() { return lazyCall_("nex", "caseProcAiLiveExec_", this, arguments); }
function caseProcAiLiveTools_() { return lazyCall_("nex", "caseProcAiLiveTools_", this, arguments); }
function caseProcAiLogGaps_() { return lazyCall_("nex", "caseProcAiLogGaps_", this, arguments); }
function caseProcAiMaskMsgs_() { return lazyCall_("nex", "caseProcAiMaskMsgs_", this, arguments); }
function caseProcAiMask_() { return lazyCall_("nex", "caseProcAiMask_", this, arguments); }
function caseProcAiNexAskItems_() { return lazyCall_("nex", "caseProcAiNexAskItems_", this, arguments); }
function caseProcAiNexBase_() { return lazyCall_("nex", "caseProcAiNexBase_", this, arguments); }
function caseProcAiNorm_() { return lazyCall_("nex", "caseProcAiNorm_", this, arguments); }
function caseProcAiOpts_() { return lazyCall_("nex", "caseProcAiOpts_", this, arguments); }
function caseProcAiOwnerRows_() { return lazyCall_("nex", "caseProcAiOwnerRows_", this, arguments); }
function caseProcAiReadJson_() { return lazyCall_("nex", "caseProcAiReadJson_", this, arguments); }
function caseProcAiRouteTable_() { return lazyCall_("nex", "caseProcAiRouteTable_", this, arguments); }
function caseProcAiRoute_() { return lazyCall_("nex", "caseProcAiRoute_", this, arguments); }
function caseProcAiSlimItems_() { return lazyCall_("nex", "caseProcAiSlimItems_", this, arguments); }
function caseProcAiStoredText_() { return lazyCall_("nex", "caseProcAiStoredText_", this, arguments); }
function caseProcAiSubJudge_() { return lazyCall_("nex", "caseProcAiSubJudge_", this, arguments); }
function caseProcAiSumCase_() { return lazyCall_("nex", "caseProcAiSumCase_", this, arguments); }
function caseProcAiSumItems_() { return lazyCall_("nex", "caseProcAiSumItems_", this, arguments); }
function caseProcAiSumLines_() { return lazyCall_("nex", "caseProcAiSumLines_", this, arguments); }
function caseProcAiSummarize_() { return lazyCall_("nex", "caseProcAiSummarize_", this, arguments); }
function caseProcAiText_() { return lazyCall_("nex", "caseProcAiText_", this, arguments); }
function caseProcAiTopic_() { return lazyCall_("nex", "caseProcAiTopic_", this, arguments); }
function caseProcAiTrimN_() { return lazyCall_("nex", "caseProcAiTrimN_", this, arguments); }
function caseProcAiTrimObj_() { return lazyCall_("nex", "caseProcAiTrimObj_", this, arguments); }
function caseProcAiValKey_() { return lazyCall_("nex", "caseProcAiValKey_", this, arguments); }
function caseProcAiValueForms_() { return lazyCall_("nex", "caseProcAiValueForms_", this, arguments); }
function caseProcAiVarSpots_() { return lazyCall_("nex", "caseProcAiVarSpots_", this, arguments); }
function caseProcAiWeeklyFrom_() { return lazyCall_("nex", "caseProcAiWeeklyFrom_", this, arguments); }
function caseProcAiWeekly_() { return lazyCall_("nex", "caseProcAiWeekly_", this, arguments); }
function caseProcAiYmd_() { return lazyCall_("nex", "caseProcAiYmd_", this, arguments); }
function nxCaseCalcToolSave_() { return lazyCall_("nex", "nxCaseCalcToolSave_", this, arguments); }
function nxCaseChatGuide_() { return lazyCall_("nex", "nxCaseChatGuide_", this, arguments); }
function nxCaseChatToolNames_() { return lazyCall_("nex", "nxCaseChatToolNames_", this, arguments); }
function nxCaseChatToolRun_() { return lazyCall_("nex", "nxCaseChatToolRun_", this, arguments); }
function nxCaseChatTools_() { return lazyCall_("nex", "nxCaseChatTools_", this, arguments); }
function nxCaseReportParts_() { return lazyCall_("nex", "nxCaseReportParts_", this, arguments); }
function nxCaseReportTarget_() { return lazyCall_("nex", "nxCaseReportTarget_", this, arguments); }
function nxCaseSaveFolder_() { return lazyCall_("nex", "nxCaseSaveFolder_", this, arguments); }
function nxOutProgRun_() { return lazyCall_("nex", "nxOutProgRun_", this, arguments); }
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
// ============================================================
// [2026-12-03 셀프혁신] 세무사님 「스스로 성장하는 셀프혁신기능을 구현하고 싶다 … 즉시 또는 야간작업으로 … 하루단위로 대응」
//  → 검토서(총괄관리자/_기록/셀프혁신_검토서_20261203.html 일곱째 판) → 「권장대로 만들고 커푸배 하라」
//  → 「내가 더이상 시스템 업그레이드에 신경쓰지 않을 수준으로 구현하라」.
// 이 파일(서버, AI 비용 0): 셀프혁신 고리의 「재기·모으기」와 「세무사님 단추」를 맡는다. 고치는 손은 이 PC의 밤 작업(Claude 예약 작업).
//  ① 심장박동 — 밤 일(2·3·4·5시·1분 틱·아침 브리핑)과 PC 밤 작업이 제때 돌았나. 빠지면 셀프개선 장부에 급함 1 줄(si_cands_ 끝에서 sv_cands_).
//  ② 말씀 대장 — PC가 대화 기록에서 센 세무사님 방향 말씀 18 갈래(_말씀대장.json). 최근 7일 같은 갈래가 3번 넘게 다시 나오면 장부 줄
//     (세무사님이 같은 말씀을 또 하시기 전에 시스템이 알아채기 — 검토서 3-1·5-3).
//  ③ 고칠 준비 → 텔레그램 [반영]/[보류] — PC 밤 작업이 고친 판을 시험까지 마쳐 _셀프혁신_준비.json에 적으면, 1분 틱(10분마다)이 한 건씩 단추로 보낸다.
//     누르신 답은 _셀프혁신_반영.json에 적고, 다음 PC 밤 작업이 [반영]만 정해진 배포 차례대로 올린다(㉤). 올린 결과도 한 번 알린다.
//  ④ 성적표 한 줄 — 위 셋과 장부를 모아 _셀프혁신_성적표.json(30일)·아침 브리핑 한 줄·속성 SV_CARD.
// 세법 문장·세액 값·고객 자료는 이 고리가 고치지 않는다(PC 밤 작업 지시문에 ✕로 박음 — 검토서 9절 처방 네 단계).
// ============================================================
var SV_DIR_FILES_ = { words: '_말씀대장.json', ready: '_셀프혁신_준비.json', decide: '_셀프혁신_반영.json', card: '_셀프혁신_성적표.json', perf: '_성능찾기.json' };
var SV_PC_LATE_H_ = 30;      // PC 밤 작업 준비 파일이 이만큼 안 바뀌면 「안 돎」
var CX_AI_NOAI_ = false;  // [2026.10.22 넥스가 주인] 화면이 noAi로 부른 사건처리 단계 — GAS 안에서 AI를 부르지 않고 못 푼 쟁점은 넥스에게(caseProcTimed_가 켬)
// ── 사건 사실 — 1번 세션 cpFacts_(없으면 임시 변환). 결과물·이전 보고서·참고자료·사무소 계산표(read.use "제외 후보")는 입력으로 쓰지 않는다(블라인드 원칙),
//  단 경정·수정·불복 사건의 당초 신고서는 입력(기신고서가 입력 — 세무사님 원칙). 한 실행 안에서는 한 번만 만든다(2분 메모)
var CX_FACTS_MEMO_ = null;
// [2026.10.23 ㅌ7] 처리개요 칸의 한국어 이름 — 질문 카드에 코드 이름(giftAmount)이 그대로 보였다(가상증여9, 모든 노출 글은 한국어)
var CXG_OV_KO_ = { giftAmount: '증여재산가액', giftDebtAssumed: '인수채무액(부담부증여)', giftDebtProven: '인수채무 객관적 입증 서류(§47③ 단서)', giftPriorAmount: '10년 내 같은 증여자 증여 합산액', giftPriorPaidTax: '기증여분 증여 당시 산출세액', giftPriorDeductionUsed: '기증여분 증여재산공제 사용액', giftAppraisalFee: '감정평가수수료', giftDate: '증여일', 기준일: '기준일' };
var AK_IN_SANDBOX_ = false;
// ============================================================
// [2026-12-11] 넥스 도구 「양도코리아」 — job 서버 쪽 대리(가벼움). 몸은 양도코리아 서버(gs-ydk/Ydk.js).
// 세무사님 12-11 「양도코리아관련하여 허락한다」 → 「별도서버에 구축하라」(세무관청 서버 gs-gov 와 따로).
//  · ydk_nex_(input) — 넥스 도구 yangdo_korea. 넥스가 양도코리아를 부림(12-15 세무사님 「모두 알아서 해야 하는데」·「을지문덕 사건 처리하면서
//    양도코리아로 신고하라 라고 하면 임무 완수를 할 수 있나?」 → 「맞다」): status · windows · read · children · uia · start
//    · open(글자 누르기)·tap(자리 누르기)·fill(칸 이름으로 값)·type·pick(고르기)·key·close·esc·scroll.
//    마감·전자신고 파일·지우기·백업/복원·업데이트는 넥스가 바로 못 누름 → job_propose_action yangdo_press 카드 → 세무사님 [실행] → ydk_pressApproved_.
//    일감을 양도코리아 서버에 걸고(ydk_put_) PC 손 프로그램이 가져가 한 결과를 기다린다(ydk_wait_, 40초씩 4번까지).
//  · ydkLinkEntry_ — 양도코리아 서버 → job 서버 { action:'__ydklink', op:'verify' }: 연결 열쇠 확인만(되묻는 함수 없음)
// 비밀번호·인증서 칸에는 넣지 않는다(파일 비밀번호·인증서 암호는 세무사님). 주민번호는 서류로 확인된 장부 값일 때만(12-15 「맞다」 — 넥스 지시문).
// ============================================================
var YDK_SERVER_URL_ = 'https://script.google.com/macros/s/AKfycbxsrnDBpsN4F-HZwrqM93GWjxcQS40aZP8gWD3M_KwALA0VXjwhiV6ufwmW8RgdPMs2/exec'; // 양도코리아 서버 웹 앱 주소(/exec) — 세무사님 편집기 첫 배포 뒤 채움(gs-ydk/server-url.txt와 같게)

// 화면·카드 입구(로그인 표가 있어야 닿는 manageApp_call 길) — Code.js가 YDK_ACTIONS_.indexOf(body.action)만 부름
// [12-16] 차례표(ydk_plan)·차례표 실행(ydk_autorun)도 화면·GAS가 바로(토큰 0) — 넥스가 부르는 도구는 세무사님 화면에서도 직접 누를 수 있게(공통원칙 1절).
//  실행은 넣기까지만(마감·전자신고 파일·지우기는 손 프로그램 문이 [실행] 표 없이는 거절), dryRun 기본 true
var YDK_ACTIONS_ = ['ydk_press', 'ydk_plan', 'ydk_autorun'];
// ============================================================
// [2026.10.15] 상담 음성메모 — 접는 폰 커버화면에서 아래로 밀어 여는 녹음 화면(manage/aichat.html nxCm*)의 서버 쪽.
// 세무사님 요청: 시작·일시정지·다시 시작·종료로 납세자 상담을 녹음하고, 종료하면 글로 요약해 사건 폴더에
// 상담내용 .md로 저장. 사건 연결은 화면에서 후보 버튼을 골라 확정한다(말로 들은 대로 자동 연결하지 않음).
//
// 흐름
//  1) consult_chunk  — 녹음 파일을 2MB 조각으로 받는다(휴대폰 통신이 잠깐 끊겨도 그 조각만 다시 보냄). 임시 폴더에 보관.
//  2) consult_finish — 조각을 합쳐 사건 폴더/상담녹음/에 원본 음성으로 저장하고, 처리 작업을 줄에 세운 뒤 1초 뒤 트리거를 건다.
//  3) consult_runQueue_(트리거) — 제미니에 음성을 한 번 올리고, 10분 구간씩 받아쓴 뒤(긴 상담을 한 번에 받아쓰면 응답이
//     너무 길어 서버 제한 시간에 걸린다), 모은 녹취록으로 요약을 만들어 사건 폴더에 상담내용_날짜_시각.md(요약+녹취록) 저장.
//     한 번 실행은 4분 30초까지만 하고 남으면 다음 트리거로 이어간다(Apps Script 실행 6분 제한).
//  4) consult_status — 화면이 진행 상황을 묻는다. 휴대폰이 꺼져 있어도 서버 처리는 계속된다.
//  [2026-12-30 다-1] 3)의 받아쓰기는 이제 사무소 구글 서버의 Whisper가 한다(아래 「받아쓰기를 사무소 구글 서버 안에서」). 고객이 동의한 녹음만 받아쓴다.
// 비용은 유료질문 기록(kind 'consult')에 남는다. 받아쓰기는 들린 것만 — 안 들리면 [불명확]으로 적고 추측하지 않는다.
// ============================================================
var CONSULT_MODEL_ = 'gemini-3.6-flash';
var POA_ACTIONS_ = ['poa_make', 'poa_status', 'poa_submitted'];
// [2026-12-17] 국세 과세표준신고서 본체(증여 별지 제10호·상속 제9호·양도 제84호 본표)를 md 서식으로 채운다.
//  세무사님 원문(12-17): 「…증여세신고서를 pdf로 만든다고 대답하고서는 멈췄다. 아니 내가 요구하는 것은 md서식에 데이타를 채워넣는 서식작성이었다.」
//   → 「신고서 본체도 만들어라. 그리고 md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」
//  원인: 12-02 서식 목록에서 국세 신고서 본체만 「화면 PDF」 길(print_pdf)로 남겨 md 서식이 없었다 — 넥스가 PDF를 제안하고 멈춤.
//  길: 사건에 저장된 세액계산(장부 계산·경우(안)·화면 저장) 하나를 고른다 → 저장된 입력으로 엔진을 다시 돌린다(runUiEngineCalcTool_)
//   → 원본 서식 출력 모듈(job.netax.kr/app/formprint/mappers.js — 화면 원본 PDF와 같은 칸 지도)이 칸 값을 낸다
//   → 양식(templates/보고서/<서식>.md, tools/sform-parts/l-taxreturn.js)의 ⚠[확인필요: 칸 키] 자리에 넣는다. 넥스·사람은 금액을 짓지 않는다.
//  인적사항은 사건 장부(수증자·증여자·피상속인 칸)·고객관리·세무대리인 정보로 채우고, 모르는 칸은 ⚠로 남겨 여쭌다.
var TXR_FORMS_ = {
  '증여세과세표준신고서': { tax: '증여세', map: '증여10호', tool: 'calculate_gift_tax', rate: '㉟',
    ask: ['①', '②', '④', '⑦', '⑧', '⑨', '⑩', '⑪', '⑮', '서명~신고인 성명(서명란)', '서명~관할 세무서 이름("세무서장" 앞)'],
    phones: [['⑥~전화번호(자택) (수증자)', '⑥~전화번호(휴대전화) (수증자)'], ['⑫~전화번호(자택) (증여자)', '⑫~전화번호(휴대전화) (증여자)']],
    pays: [['51~납부방법 — 연부연납 금액', '51~납부방법 — 연부연납 납부 및 신청일'], ['52~납부방법 — 분납 금액', '52~납부방법 — 분납 납부 및 신청일'], ['53~납부방법 — 신고납부 금액', '53~납부방법 — 신고납부 납부 및 신청일']] },
  '상속세과세표준신고서': { tax: '상속세', map: '상속9호', tool: 'calculate_inheritance_tax', rate: '㉒',
    ask: ['①', '②', '④', '⑤', '⑧', '⑨', '⑪', '⑬', '⑭~⑰~세무대리인 관리번호(⑯)', '신고인(서명)', '세무서장'],
    phones: [['⑥~전화번호(자택)', '⑥~전화번호(휴대전화)']],
    pays: [['㊷~연부연납 (납부·신청 일자)', '㊷~연부연납 — 납부·신청 일자'], ['㊸~물납', '㊸~물납 — 납부·신청 일자'], ['㊹~분납 (현금)', '㊹~분납 — 납부·신청 일자'], ['㊺~신고납부 (현금)', '㊺~신고납부 — 납부·신청 일자']] },
  '양도소득세과세표준신고서': { tax: '양도소득세', map: '양도84호', tool: 'calculate_transfer_tax_multi', rate: '',
    ask: ['귀속연도', '①@성명', '①@주민등록번호', '①@주소', '①@전화번호', '②@성명', '②@주민등록번호', '②@양도자산소재지', '②@관계', '신고인서명', '세무서', '세무대리인@관리번호'],
    phones: [], pays: [] }
};
var TAXRET_ACTIONS_ = ['taxret_make'];
// ---------- [2027-01-01] 예산실 「지켜보기」 — 세무사님 「구독한도의 주간단위, 월간단위 같은 정보를 잘 알아야 선제적으로 전환엽에 대한 판단을 할 수가 있겠구나. 그리고 대부분의 업무가 월말마감이라 월말부하를 반영해야」 「현재 울트라요금제이니 먼저 만들고 지켜봐도 될 것 같다」 ----------
//  계획서: 관점2 구독을 넥스로 돌리기(2027-01-01) 추진 차례 1번. 비용 기록 시트와 사건 목록만 읽는다(AI 0원, 새 예약 없음 — 밤 4시 재기에 얹음).
//  지켜보기는 「지금이면 구독으로 보냈을지」를 적기만 한다. 업무지시의 길과 요금제는 바꾸지 않는다.
var UW_SINCE_MIN_ = '2027-01-01'; // 세무사님 「12월 분석은 의미없다」 — 2026년 기록은 기준으로 쓰지 않는다
var UW_RESET_ = { dow: 2, hm: '13:00' }; // 구독 주간 한도가 새로 차는 때(기본 화요일 13시)
// [2026-11-28] 이름에 「현금영수증」이 없어도(「○○_양도비용_신고수수료」 등) 앞머리 「고객명_」을 고객명으로 — 영수증인지는 목록 조건(receipt_scanQuery_)·수금 기록 때 글자로 가린다
var RSMS_NAME_RE_ = /^(.+?)_/;

var SF_ACTIONS_ = ['sf_copy_item', 'sf_unzip_to_folder', 'sf_mail_get', 'sf_mail_save', 'sf_cal_add', 'sf_cal_update', 'sf_cal_delete', 'sf_ext_log', 'sf_ext_stats', 'sf_fp_info', 'sf_fp_subs', 'sf_fp_move', 'sf_fp_undo', 'sf_fp_log', 'sf_fp_text'];

var NTF_TAX_ = { 법인: '303', 종소: '305', 종합소득: '305', 소득: '305', 상증: '306', 상속: '306', 증여: '306', 양도: '307', 부가: '308', 종부: '311', 원천: '312', 기타: '999' };
// [2026-12-25] 「갑 사건 처리하자」 신고 차례표(토큰 0) — 넥스 도구 filing_chain
//  세무사님 12-24 「양도코리아에 있는 모든 기능이 흡수되었으니 갑 사건 처리하자 라고 하면 신고사건이면 신고내용을 자체적으로 돌려
//  검토서와 신고서첨부용 참고조서를 작성하고 나서 홈택스신고시 제출할 파일을 정리하여 신고제출폴더에 복사해 넣고 양도코리아에 입력하면서
//  그 결과물을 확인하면서 홈택스와 위택스로 신고서 제출(직전)까지 수행할 수 있어야 한다」
//  12-25 「검토조서 맞다. 위하고가 맞다. 홈택스는 파일검증까지 만이다. 위택스는신고앞」 → 「권커푸배」
//  · GAS가 사건 폴더·계산 저장본·보고서 폴더·_신고제출 폴더를 보고 일곱 차례 가운데 끝난 것·다음 것·쓸 도구를 돌려준다.
//  · 양도코리아·홈택스·위택스 차례는 GAS가 바깥 화면을 볼 수 없어, 넥스가 그 도구로 확인한 뒤 mark로 적는다(맞댄 숫자를 note에).
//  · 이 도구는 아무것도 누르지 않는다. 홈택스는 파일 검증까지, 위택스는 신고 단추 앞까지 — 제출·신고는 세무사님(그 뒤 단계는 다음 판).
var NXFC_STEPS_ = [
  { k: 'calc', name: '세액 계산(사건 장부 → 계산 저장본)', how: '장부 칸이 채워졌는지 보고 calc_scenario(사건 지휘) 또는 세액계산 도구로 계산·저장. 넥스가 머릿속으로 세액을 쓰지 않는다.' },
  { k: 'review', name: '검토서(종합검토서·개별검토서 — 사무소 안)', how: 'report_parts do=template label="종합검토서" → 계산 저장본 숫자를 인용해 쓴 뒤 save_file_to_folder(reportKind 종합검토서)로 「보고서」 폴더에.' },
  { k: 'memo', name: '검토조서(세무서에 신고와 함께 내는 참고 문서)', how: 'report_parts do=template label="검토조서" → 틀 작성 안내대로 → save_file_to_folder(reportKind 검토조서). 이미 있으면 세무사님 말씀 없이 덮어쓰지 않는다.' },
  { k: 'submit', name: '_신고제출 폴더에 제출 서류 복사(홈택스 첨부 기준)', how: 'case_files로 PDF를 보고 doc_organize do=submit_plan ids=[넣을 PDF 파일 ID 순서대로]로 묶음 안 → 세무사님 화면 확인 뒤 _신고제출에 복사.' },
  { k: 'ydk', name: '양도코리아 입력·결과 맞대기', how: 'yangdo_korea action=plan(caseId) → 빈 값은 묶어 여쭘 → action=autorun(caseId, dryRun:false) → 신고서 화면을 action=read로 읽어 납부세액을 계산 저장본과 맞댄다 → 같으면 filing_chain action=mark step=ydk note="양코 납부 ○원 = 넥스 계산 ○원". 마감저장·전자신고 파일 만들기 비밀번호는 세무사님 몫.' },
  { k: 'htx', name: '홈택스 전자신고 파일 올리기·파일 검증(제출 안 함)', how: 'yangdo_korea action=htx_upload files=[{enc:"양도코리아가 만든 파일 이름.enc"}] verify="형식검증하기" (또는 따로 yangdo_korea action=htx_verify button=형식검증하기 → 내용검증하기) — 검증 단추만 넥스가 누르고 결과(오류 수)를 읽음 → 오류 0이면 mark step=htx. 「전자파일 제출」은 누르지 않는다.' },
  { k: 'wtx', name: '위택스 지방소득세 신고서 칸 채우기(신고 단추 앞까지)', how: 'wetax action=find q="양도소득분" → open → fill(계산 저장본의 지방소득세 숫자) → read로 칸이 들어갔는지 확인 → step(button="다음"·"세액계산")으로 마지막 확인 화면까지 넘기며 read로 숫자 맞대기 → mark step=wtx. 「신고」 단추는 누르지 않는다(신고·납부는 세무사님).' }
];
var SFORM_ACTIONS_ = ['sform_fill'];
// [2026-12-16] 넥스 서식 도구(office_form) — 관청 서식·의뢰인 서식(REPORT_SFORM_LABELS_ 전부)을 넥스가 원본 서식 그대로 채운다.
//  세무사님 원문(12-16, 12-16 실사건): 「넥스에게 증여세신고서와 연부연납신청서를 작성하라고 했더니 보고서형태로 작성을 하네? 왜 서식을 작성하지 못하나?」
//   → 「서식을 만들때 내가 장식용으로 만들었겠냐?」 → 「전수조사해서 고치고 커푸배하라. 그리고 이런 종류의 말도 안되는 문제의 재발방지대책을 강구하라」
//   / 「내가 수동으로 하는 일은 모두 넥스가 대신할 수 있어야 한다고 대체 몇번을 말해야 알아듣냐?」
//  원인: 12-02 서식 142장을 화면 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」 단추로만 내고 넥스 길을 안 만들었다 —
//   넥스는 양식이 있는 줄 몰라 「작성용 초안 — 공식 서식 아님」이라 적은 보고서 글을 지었다.
//  이 파일 = 그 단추와 같은 일: 같은 양식(드라이브 업무관리자/보고서템플릿의 서식 이름 .md, 없으면 저장소 판) → 같은 미리 채우기
//   (고객관리·세무대리인 정보 — EumSign.js eumAdmSignPrefill_, 화면 rwFillSform_과 같은 칸) → 넥스가 빈 칸·⚠ 칸만 채움 →
//   같은 저장 자리(사건 「보고서」 정식 이름 — reportSaveTarget_). 칸 이름·인쇄 문장은 원본 그대로여야 저장된다(GAS가 대조).
//  저장한 파일은 보고서 탭에서 원본 서식 모양(서식표)으로 보이고 인쇄·PDF·이음챗 서명 받기가 그대로 된다.
var NXF_TPL_URL_ = 'https://job.netax.kr/gs-backend/templates/' + encodeURIComponent('보고서') + '/';
var NXF_MARK_RE_ = /<!--\s*서식표\s*[:：]/;

var OFCP_DIR_ = '_오피스텔기준시가';

var SYSADMIN_PLAN_NAME_ = 'NX_장기개발계획.md';
var SYSADMIN_CHECKLIST_NAME_ = '체크리스트.md';
// 값 주인 우열 — 같은 급 이상만 덮는다
var LEDGER_RANK_ = { 세무사님: 3, 넥스: 2, 서류: 1, 규칙: 1, 추정: 1, 계산: 1 };
// [2026.11.13 5차 다] 넥스가 고를 수 있는 역할이 열둘뿐이라 수용재결서·보상금 내역·건축물대장 같은 흔한 서류를 「기타」로 확정했다(실사건 9건) — 실사건에서 나온 종류를 더함
var LEDGER_DOC_ROLES_ = ['양도계약서', '취득계약서', '증여계약서', '등기부', '등기신청서·등기필증', '건축물대장', '토지대장', '전소유자 분양계약서', '분양권 매매계약서', '중개대상물 확인설명서', '수용재결서', '손실보상 협의서', '보상금 내역·영수증', '수용사실 확인서', '입금·통장 내역', '취득세 영수증', '영수증', '장례비 영수증', '간편계산서', '감정평가서', '매매사례·공시가격', '신고서', '사망 서류', '상속재산분할협의서', '재산조회 회보서', '등초본', '가족관계', '공부 자료(조회)', '세무조사 통지서', '과세예고통지서', '납세고지서·결정통지서', '경정청구서', '불복 청구서·결정서', '확인서·문답서', '법인등기부', '정관', '주주명부', '재무제표', '기타']; // [2026-11-27 목적점검 3차] 조사·불복·가족법인 서류도 고를 역할이 있게(예전엔 「기타」밖에 없었음)
// 한 실행 안의 읽기 메모 — 사건 처리 저장 파일을 불러올 때마다(질문·결정을 장부에서 붙임) 드라이브를 다시 읽지 않게. 쓰기(ledgerMutate_)는 잠금 안에서 늘 새로 읽고, 쓴 뒤 메모를 바꾼다
var LEDGER_MEMO_ = {};
// ── 증여·상속 — 계산기 칸을 장부 줄로(처리개요 단계 끝에서 부름) ──
// 증여: 처리개요 칸 = 계산기 칸(GI_CALC_KEYS_ + 기납부세액·이미 쓴 공제) → g.<칸>. 값 주인은 그 칸 근거 기록(filled.src)으로 가른다.
// 상속: 상속 사실(caseProcInhFacts_ — 서류 + 세무사님 세부 답 ihChoices)을 계산기 입력 단위로 → i.<칸>. 세무사님이 장부에서 이 칸을 직접 고치면 그 값이 이긴다(규칙 ①).
var LEDGER_GIFT_KEYS_ = ['giftDoneeName', 'giftDonorName', 'giftRelation', 'giftAmount', 'giftDebtAssumed', 'giftDebtProven', 'giftPriorAmount', 'giftPriorPaidTax', 'giftPriorDeductionUsed', 'giftAppraisalFee', 'isMarriageGift', 'isBirthGift', 'giftPriorMarriageDeductionUsed']; // [2026.10.31 I] 혼인·출산공제 칸(_기능부족신고 10-30 — 장부 계산이 혼인·출산공제를 못 넣던 것)
// ── 증여 값 = 장부 줄 [2026.10.28 시정 2단계 — 증여] ──
// 세무사님 원칙(10-16) "처리개요는 요약, 증빙·사이드바 답은 계산기 칸으로 직접". 증여 계산 칸(LEDGER_GIFT_KEYS_)의 값과 출처는 장부 g.<칸> 줄 하나다.
//  근거 기록(filled)의 증여 칸은 장부에서 뽑은 모양, 처리개요 증여 칸은 장부를 보여 주는 요약(ledgerGiftOvSync_)이다.
//  처리개요·세액계산 화면에서 세무사님이 직접 고친 증여 칸은 사건 고치기 입구에서 세무사님 값으로 장부에 적는다(ledgerGiftFromOvEdit_, 세무사님 결정 10-28 "직접 고침 유지").
// [2026.10.29] 사건분류·기준일도 같은 길(세 세목 모두) — 근거 기록의 그 칸은 장부 줄에서, 화면 고침은 장부로, 장부 고침은 처리개요·사건 줄(기준일은 법정일까지)로
var LEDGER_FILLED_KEYS_ = LEDGER_GIFT_KEYS_.concat(['사건분류', '기준일']);
// 넥스 도구(채팅 넥스 case_ledger · 지휘 넥스 case_ledger) — 바로 실행. 세무사님 말씀을 옮긴 값은 kind 세무사님(값 주인)·by 넥스(적은 이)
// [2026.11.04 한 길] 세무사님 전용 칸(특수관계·시가·감정가·사전증여) — 넥스 값은 막지 않고 잠정으로 적고 여쭐 것으로 세운다(공통원칙 5절: 모르는 값에서 멈추지 않는다 / 특수관계는 세무사님 답으로만)
var LEDGER_USER_ONLY_RE_ = /relation|relfmv|fmv|marketvalue|시가|특수관계|가족관계|감정가|appraisal|donorrelation|giftrelation|giftprior|priorgift|사전증여|합산/i;
// 의뢰서 등이 말한 거래(날짜·금액)를 계산기 칸의 서류 값과 맞댄다 — 다르면 서류 값으로 계산하되(세무사님 결정 10-29 권장안 3 "서류가 이기되, 다르다는 사실을 질문으로")
//  'chk:가설.<칸>' 줄을 보류로 세운다: 사이드바 질문 목록에 보이고(계산은 막지 않음), 검토서 "추가로 확인할 사항"에 들어간다. 같아지거나 가설이 사라지면 GAS가 세운 줄은 내린다
// [2026-11-13 4차 42] 의뢰 메모의 상속·증여 말(예금·장례비·시가·공시)도 — 같은 말이 세목마다 다른 칸이면 줄을 여럿 두고, 쓰는 곳이 사건(주·함께 보는) 세목에 맞는 줄을 고른다
var LEDGER_HYP_CALC_ = [[/^(양도|매도|매각|잔금)/, 'c0.totalPrice', 'c0.date'], [/^(취득|매수)/, 'a0.acquisitionPrice', 'a0.acquisitionDate'], [/^분양/, 'a0.acquisitionPrice', ''] /* [2026-11-27 목적점검 3차 F2] 분양가는 취득가액 쪽 말(분양 계약일은 취득일이 아니라 날짜 길은 없음) — 메모에 새 집 취득 금액도 있으면 값이 둘이 되어 여쭌다 */, [/^증여/, 'g.giftAmount', '기준일'], [/^(사망|상속개시)/, '', '기준일'], [/^(대출|채무)/, 'i.debtAmount', ''],
  [/^금융/, 'i.financialAmount', ''], [/^장례/, 'i.funeralAmount', ''], [/^(시가|매매사례)/, 'i.realEstateAmount', ''], [/^(시가|매매사례|공시|기준시가)/, 'g.giftAmount', '']]; // 상속 부동산은 시가 말만(공시는 물건마다 달라 합치면 틀림), 증여는 시가·공시를 함께 띄워 여쭘(평가 방법 고르기)
var LEDGER_ADV_KINDS_ = { 문의: 'inqs', 쟁점: 'issues', 대안: 'alts', 근거: 'basis', 위험: 'risks', 권고: 'recs', 보고서: 'reports' };
var CASEPROC_AI_TOOLS_ = [
  { name: 'case_view', description: '사건 보기 — 사건 기본(세목·업무유형·납세자·기준일·법정기한·폴더), 사건파악 가설(출처별), 지난 결정 수, 질문. 처리를 시작할 때 맨 먼저 부른다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'calc_fill', description: '세액계산기 칸 채우기 — 서류 규칙·사실·교차검증으로 계산기 칸을 채우고(공시가격·실거래가 조회 포함), 채운 칸(값·출처)·남은 칸(왜 필요)·미결 쟁점·되돌아갈 힌트·질문을 돌려준다. 새 사실이 생기면 다시 부른다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'doc_facts', description: '서류 정리 결과 — 서류마다 GAS 규칙이 뽑은 값(등기 소유권 이력·가족관계 목록·계약 당사자·대금·통장 거래·공시가격 등)을 표로. 종류(type)·파일·낱말로 좁혀서 부른다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, type: { type: 'string', description: 'registry·family·contract·bank·officialprice·realprice·appraisal·lease 등(비우면 종류별 개수만)' }, file: { type: 'string' }, find: { type: 'string' }, max: { type: 'number' } }, required: ['caseId'] } },
  { name: 'forms_check', description: '서식 대조 — 세액인쇄 서식 PDF 유무, 참고자료(기신고서)와 차이(참고만).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  // [2026.10.19 B-5 조견표 세션] 서식을 막는 빈 칸 — calc_fill 다음(질문 고르기·urgent 표시에)
  { name: 'form_needs', description: '필요 서식·빈 칸 — 이 사건 세목의 법정서식(본표·부표)마다 칸 수와 값 있음/빈 칸/화면 입력(확인 불가)/계산기에 없음, 서식을 막는 빈 칸 목록(계산기칸·질문id = calc_fill 질문 target과 같은 꼴, 20개까지). 토큰 0.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  // ---- [2026.10.19 빠진 도구 — 도구대조 문서 2절] 재료는 1번 cpFacts_(facts-fix)·2번 CrossCheck*.js(crosscheck) — 속 함수는 고치지 않고 감싸기만 ----
  { name: 'facts_find', description: '사실 찾기 — 사건 서류에서 뽑은 사실(1번 사실 목록)을 조건으로 좁혀 표로: 종류(kind 낱말)·자산·사람·날짜 범위·금액 범위. 출처 파일·위치·판독 확신도·사본 표시 포함.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, kind: { type: 'string' }, asset: { type: 'string' }, person: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, min: { type: 'number' }, max: { type: 'number' }, limit: { type: 'number' } }, required: ['caseId'] } },
  { name: 'owner_assets', description: '명의 자산 — 그 사람(기본 납세자)이 등기 권리자인 줄(자산·원인·접수일) + 증여·상속 원인이면 바로 앞 권리자. 1세대1주택·상속주택·이월과세 판단 재료(판정은 안 함).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, person: { type: 'string' } }, required: ['caseId'] } },
  { name: 'contract_list', description: '계약 목록 — 서류 속 매매계약서마다 자산·계약일·잔금일·매매대금·당사자(역할 판독 의심 표시). 이 사건 양도분인지 다른 집 취득인지(일시적 2주택·대체취득)는 판단 몫.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'money_links', description: '돈 맞대기 — 계약 대금 회차·영수증 ↔ 통장 줄을 금액·날짜로 짝짓기(같은 돈 한 판정), 짝 없는 돈·금액 불일치. 짝 없는 돈이 무슨 돈인지는 판단 몫.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'time_order', description: '시간 순서 — 같은 계약의 계약일≤중도금일≤잔금일, 등기 순위·접수일 순서 모순, 보유기간 경계(1·2·3·10년)를 넘나드는 날짜 후보.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'people_roster', description: '사람 명단 — 서류 속 사람(이름·관계·생년·사망·주소·출처)과 같은 사람 판정·어긋남, 상속이면 상속인·재산 명단 맞대기.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'law_checks', description: '법령 갈림길 재료 — 서류 사실로 본 특례·요건 확인 줄(판정 아님, 근거만).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' } }, required: ['caseId'] } },
  { name: 'public_lookup', description: '공적 조회 — 조건을 정해 다시 조회: kind=official(공시가격, priceKind land/house/apartment, year) · real(매매사례, base 평가기준일, before/after 개월, area ㎡) · building(건축물대장) · adjusted(조정대상지역 — loc + dates[{label,date,purpose}]로 날짜별 판정·근거 공고, 토큰 0). 결과 전부와 근거키(확보자료 PDF와 같은 근거).',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, kind: { type: 'string', enum: ['official', 'real', 'building', 'adjusted'] }, loc: { type: 'string' }, dates: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, date: { type: 'string' }, purpose: { type: 'string', enum: ['일반', '거주요건'] } } } }, priceKind: { type: 'string' }, year: { type: 'number' }, base: { type: 'string' }, before: { type: 'number' }, after: { type: 'number' }, area: { type: 'number' } }, required: ['caseId', 'kind', 'loc'] } },
  // [2026.11.12 2차 전면 재검토 ①] 서류 정리 — 세무사님 화면(aichat 📂 서류 정리)에만 있던 일(10-18 원문 "문서 나누기, 여러파일을 하나의 문서로 합치기, 적절한 파일명 부여하기 등등 끝도없이 많다")을 넥스도 같은 서버 함수로.
  //  나누기·묶음 PDF 만들기는 화면(pdf-lib)이 PDF를 다시 써야 해서 서버만으로는 못 한다 — 그 둘은 계획(보기)만 돌려주고 "화면 📂에서 저장"을 안내한다.
  { name: 'doc_organize', description: '서류 정리(토큰 0) — do=rename_plan: 뜻 없는 이름(스캔001·IMG_… 등) 파일마다 읽은 종류·사람·날짜로 새 이름 제안(고객 폴더 안 바뀜) / do=rename_apply{items:[{id,newName}]}: 제안대로(또는 세무사님이 고친 이름대로) 이름 바꾸기 — 되돌리기 기록 남음. 세무사님이 "이름 정리해라"고 하셨거나 제안을 보여 드려 좋다고 하신 뒤에만 / do=scan_cands: 여러 장 사진으로 나뉜 서류·원근 보정이 필요한 사진 후보(합치기·보정은 화면 📂 서류 정리에서) / do=submit_plan{ids,groups?}: 고른 PDF를 홈택스 첨부 기준(한 파일 MB·개수)에 맞춰 종류별 묶음·번호 계획(합쳐 저장은 화면 📂에서) / do=tidy_status: GAS 저절로 정리(사진→서류별 PDF·뜻 없는 이름 바꾸기·「제출자료」 묶음 나누기)가 이 사건에 한 일과 「합칠지 모름」·「나눌지 모름」 / do=tidy_undo{kind:rename|photo|split, id}: 세무사님이 되돌리라고 하신 것 되돌리기(id = 이름은 파일ID, 사진은 pdfId, 나누기는 원본 orig) / do=tidy_merge{pdfIds}: 저절로 따로 만든 사진 PDF 둘 이상을 한 PDF로 / do=tidy_keep{id}: 그대로 두기 / do=tidy_split{orig}: 「나눌지 모름」 묶음을 짐작한 자리대로 나누기. 저절로 정리의 되돌리기·합치기·나누기는 세무사님이 말씀하셨을 때만. 이름 바꾸기 외에는 고객 폴더를 바꾸지 않는다. / 묶음 PDF 분리선: do=split_list: 이 사건에서 나눈 묶음과 확인 안 받은 것 / do=split_view{orig}: 그 묶음이 지금 어디서 잘렸나(쪽·서류 이름·자신 없는 자리) / do=split_lines{orig, sections:[{pages:[1,2], name}], skip, why}: 원본 쪽 글을 읽고 바르게 정한 선 — 모든 쪽이 sections나 skip에 한 번씩 들어가야 한다. 세무사님 넥스 창이 원본에서 다시 나누고 마지막 확인은 세무사님(세무사님이 확인하신 묶음은 못 바꾼다). / GAS 서류 규칙표: do=rules_list / do=rules_preview{kind,word,to,scope}: 넣으면 이 사건에서 몇 줄이 바뀌나 / do=rules_save{kind,word,to,scope,why} / do=rules_off{id}. kind = title(이 낱말이 쪽 맨 위에 있으면 새 서류)·notTitle(제목이 아님)·doctype(이 낱말이면 to 종류), scope = case(이 사건만)·all(모든 사건). GAS가 서류를 같은 까닭으로 거듭 틀리면 미리 보고 규칙을 고친다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, do: { type: 'string', enum: ['rename_plan', 'rename_apply', 'scan_cands', 'submit_plan', 'tidy_status', 'tidy_undo', 'tidy_merge', 'tidy_keep', 'tidy_split', 'split_list', 'split_view', 'split_lines', 'rules_list', 'rules_preview', 'rules_save', 'rules_off'] }, orig: { type: 'string' }, id: { type: 'string' }, kind: { type: 'string' }, pdfIds: { type: 'array', items: { type: 'string' } }, sections: { type: 'array', items: { type: 'object', properties: { pages: { type: 'array', items: { type: 'integer' } }, name: { type: 'string' } } } }, skip: { type: 'array', items: { type: 'integer' } }, word: { type: 'string' }, to: { type: 'string' }, scope: { type: 'string', enum: ['case', 'all'] }, why: { type: 'string' }, items: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, newName: { type: 'string' } } } }, ids: { type: 'array', items: { type: 'string' } }, groups: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, ids: { type: 'array', items: { type: 'string' } } } } } }, required: ['caseId', 'do'] } },
  // [2026.11.20] 금융거래 원시파일 한 파일로 합치기(1단계) — 세무사님 화면 💰 금융거래 합치기와 같은 서버(gs-fin)·같은 함수(FinProxy.js). 계획서 docs/_기록/금융거래_10년검토_계획서_20261120.html
  { name: 'bank_merge', description: '금융거래 합친 결과 읽기(토큰 0) — 사건 폴더의 은행 거래내역 원시파일(엑셀·PDF·사진·압축)은 GAS가 밤마다 한 번(0시~, 상속 사건과 금융분석을 의뢰한 사건) 저절로 사건 폴더의 구글 시트 하나(「금융거래_통합_…」 — 탭: 계좌 목록·거래·겹쳐서 한 번만 센 줄·확인할 것·칸 대응표·계좌별 원본)로 합쳐 둔다. 낮에 급하면 now=true — 그 자리에서 다시 합치고 셈한 뒤 결과를 준다(0원, 30초 안팎·파일이 많으면 뒤에서 이어 돌림). 이 도구는 그 결과를 읽는다: 시트 주소·합친 때·계좌마다 기간·줄·입출금 합계·끝 잔액, 확인할 것(잔액 검산 ⚠·암호·못 읽은 파일·처음 보는 서식), 합친 파일·안 넣은 파일과 까닭. 최신=false면 새 자료가 아직 안 들어간 것 — now=true로 다시 부른다. 세무사님이 시트 ✎ 칸을 방금 고치셨을 때도 now=true. 거래를 하나하나 볼 때는 시트를 file_read로 읽는다. 2단계(11-24): GAS가 같은 시트에 검토를 저절로 더한다(상속 사건은 사전증여·추정상속까지. 그 밖의 사건은 검토.상속아님=true — 증감·상대별·큰돈 같은 기초 자료만 나오니 의뢰 목적에 맞춘 분석은 ledger로 거래를 뽑아 한다) — 거래 탭 전체 잔액·안에서 옮김·상대(관련인)·성격 후보·짚임 칸, 탭 「짚을 곳」(A 자료 빈틈·B 추정상속 §15·C 사전증여 §13·D 큰돈 출처·행방)·「추정상속(§15)」·「사전증여(§13)」·「묶음」·「받을 자료」·「사건 기준」, [2026.11.25] 분석 차례대로 「증감분석」(전체 예금이 언제 얼마나 줄었나·크게 줄어든 구간 D3)·「분석대상자」(① 상속인·특수관계자 ② 주요 거래대상자 — 세입자·매수인 등, 사건 폴더 계약서에서 찾은 이름 포함 ③ 살펴볼 사람 ④ 일상 거래처)·「대상자별 거래」·「배운 것」(다른 사건에서 세무사님 판단으로 배운 짐작). 보고서: 사건 폴더 「보고서/개별검토서_금융거래.md」의 GAS 표시 사이 칸은 GAS가 저절로 채우고, 그 아래 「세무사님·넥스 의견」에 판단·소명 방향을 쓴다(GAS 칸은 고치지 않는다). 결과의 검토 칸이 그 요약. 노란 ✎ 칸(상대·성격·묶음·소명액·관련인 갈래·묶음 판단)은 세무사님 판단 — 그 값만 사실로 쓰고, GAS 후보(맞춘 까닭·짐작)는 후보로만 인용한다. 개별검토서_금융거래 검토서는 이 숫자를 인용해 쓴다. [2026.11.26] 조사·경정·불복 사건: GAS가 사건 폴더의 이미 낸 상속세 신고서(부표 1·2·3)·조사청 소명 안내·이미 낸 소명자료·조사관 지정 거래 엑셀을 읽어 탭 「신고와 맞대기」(신고 금융재산↔개시일 잔액·신고 사전증여·채무·장례비·추정상속·상속인)·「조사청 제출용」(조사관 엑셀과 같은 칸 차례 — 사용처는 거래 탭 「소명 ✎」, 근거서류는 「메모 ✎」)을 만들고, 짚을 곳 F(조사청이 묻는 곳)·E(신고와 다른 곳)를 맨 위에 둔다 — 검토.신고맞대기·검토.조사청·짚을곳.E·F. 조사청 지정 거래의 사용처를 넥스가 적을 때는 bank_note answers에 그 줄 열쇠(row:줄열쇠:소명·row:줄열쇠:메모)나 여쭐것목록의 ask:F… 열쇠로. 거래장 읽기는 ledger:{view 요약|상대별|일가|줄|흐름, who, why, text, big(이 금액 이상), from, to, limit, skip} — 줄마다 고칠 때 쓰는 열쇠가 온다.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, now: { type: 'boolean', description: 'true면 밤을 기다리지 않고 지금 다시 합치고 셈한 뒤 결과를 준다' }, ledger: { type: 'object', properties: { view: { type: 'string', enum: ['요약', '상대별', '일가', '줄', '흐름'] }, who: { type: 'string' }, why: { type: 'string' }, text: { type: 'string' }, from: { type: 'string' }, to: { type: 'string' }, big: { type: 'number' }, limit: { type: 'number' }, skip: { type: 'number' }, inside: { type: 'boolean' } } } }, required: ['caseId'] } },
  // [2026-11-27] 세무조사 위임장·위임해지 — 세무사님 「그래야 넥스가 위임,해임을 처리할 수 있다」(계획서 총괄관리자/_기록/세무조사_위임장_넥스구현_계획서_20261127.html)
  { name: 'poa_form', description: '세무조사 위임장·위임해지(토큰 0, 보고서 탭 「위임장 만들기」와 같은 GAS) — 조사사무처리규정 별지 제13호 위임장·제13-1호 위임해지를 칸만 채운 md로 사건 「보고서」 폴더에 저장한다(위임장.md·위임해지.md, 덮어쓰지 않음 — 이미 있으면 detail에 세목을 줘 따로). 세무대리인=설정 › 기본 › 세무대리인 정보, 위임자=고객관리(개인은 주민번호 앞 6자리와 뒤 첫 자리까지), 조사관서·기간·세목·제출처=사건 폴더 「세무조사 사전통지」 글자에서 GAS가 읽고, 못 채운 칸은 ⚠로 남겨 돌려준다(확인할칸 — 세무사님께 여쭐 것). 장부 「세무대리 위임」 줄(poa.*)에 위임일·해지일을 적어 지금 위임 중인지 안다. do: status(지금 위임 상태·할 일) | make(위임장) | revoke(위임해지 — 장부의 같은 조사·대리인을 이어 씀) | submitted(세무사님이 서명·날인해 냈다고 말씀하셨을 때만, revoke:true면 위임해지 제출). 세무조사 사건을 맡으면 status를 보고 위임장이 없으면 make, 수임이 끝나거나 대리인이 바뀌면 revoke. 세무서에 보내지 않는다 — 서명·날인·제출은 세무사님.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, do: { type: 'string', enum: ['status', 'make', 'revoke', 'submitted'] }, detail: { type: 'string', description: '같은 사건에 조사가 둘 이상일 때 세부명칭(예: 양도소득세) — 위임장_양도소득세.md' }, revoke: { type: 'boolean', description: 'submitted에서 위임해지 제출이면 true' }, date: { type: 'string', description: 'submitted 제출일(YYYY-MM-DD, 비우면 오늘)' } }, required: ['caseId', 'do'] } },
  // [2026-12-16] 관청·의뢰인 서식 142장(NexForm.js) — 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」와 같은 양식·같은 미리 채우기·같은 저장 자리
  { name: 'office_form', description: '관청·의뢰인 서식 채우기(토큰 0, 보고서 탭 「관청 서식 만들기」·「의뢰인 서식 만들기」와 같은 GAS) — 연부연납허가신청서·납부기한등연장신청서·결정경정청구서·이의신청서·심사청구서·조세심판청구서·사전증여재산확인신청서·상속인금융거래조회위임장·사업자등록신청서·해명자료·상담확인서·증여계약서·표준근로계약서·4대보험 신고서 등 서식 142장을 원본 칸 그대로 채운다. '
    + '세무사님이 「○○신청서·○○청구서·○○신고서·위임장 작성(만들어)」라고 하시면 보고서 글로 짓지 말고 이것(국세 과세표준신고서 본체 — 증여세과세표준신고서(별지 제10호)·상속세과세표준신고서(제9호)·양도소득세과세표준신고서(제84호) — 도 md 서식: do=make{form, calcId}면 GAS가 저장된 계산으로 금액을 채워 바로 저장, 금액은 넥스가 짓지 않음). 목록에 없는 서식(예: 종합소득세·부가세·법인세 신고서 본체)은 「md 서식이 없습니다」라고 말씀드리고 멈춘다 — 보고서 글·PDF·비슷한 서식으로 대신하지 않는다(세무사님 12-17 「md서식이 없으면 없다고 해야지 무슨 이상한 짓을 하지 못하게 막아라」). '
    + 'do: list{q}(서식 이름 찾기) | get{form}(원본 양식 — 고객 성명·주소·등록번호(앞 6자리·뒤 첫 자리)·세무대리인 칸은 GAS가 미리 채움, 남은칸 목록) | save{form, content, detail, overwrite} | make{form, calcId, which·who(신고인이 여럿), installment·split(연부연납·분납 금액), filing(신고구분)}(국세 신고서만 — GAS가 채워 저장, 계산 저장본이 여럿이면 목록이 돌아오니 calcId로 고름). '
    + 'get으로 받은 양식 글을 그대로 두고 값만 채운다 — 굵은 칸 이름·제목·인쇄 문장·표 「^」「<」·{서명}·숨은 작성 안내는 바꾸지 않는다(바뀌면 GAS가 저장을 거절). 값은 사건 장부·저장된 계산(case_ledger do=calc·calc_scenario)에서, 근거 없는 칸은 ⚠ 그대로 두고 세무사님께 여쭌다. 신청인이 여럿이면 사람마다 한 장(detail=신청인 이름). '
    + '저장은 사건 「보고서」에 서식 이름 정식 이름으로(같은 이름이 있으면 덮어쓰지 않음 — 세무사님이 고치라고 하셨을 때만 overwrite:true, 직전 판은 _이전판). 보고서 탭에서 원본 서식 모양으로 보이고 인쇄·PDF·이음챗 서명 받기가 된다. 세무서 제출·서명·날인은 세무사님.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, do: { type: 'string', enum: ['list', 'get', 'save', 'make'] }, calcId: { type: 'string', description: '국세 신고서 — 채울 계산 저장본 id(tc_…)' }, which: { type: 'number' }, who: { type: 'string' }, installment: { type: 'number', description: '국세 신고서 — 연부연납 신청 금액' }, split: { type: 'number', description: '국세 신고서 — 분납 금액' }, filing: { type: 'string', description: '국세 신고서 — 예정신고·확정신고·기한 내 신고·수정신고·기한 후 신고' }, q: { type: 'string', description: 'list — 서식 이름 낱말' }, form: { type: 'string', description: '서식 이름(list 결과 그대로, 예: 연부연납허가신청서)' }, content: { type: 'string', description: 'save — get 양식에 값을 채운 글 전체' }, detail: { type: 'string', description: '같은 서식이 둘 이상일 때 세부명칭(예: 신청인 이름)' }, overwrite: { type: 'boolean', description: '세무사님이 그 서식을 고치라고 하셨을 때만 true' } }, required: ['do'] } },
  // [2026.11.25] 넥스가 금융 시트에 쓰는 길 —세무사님이 넥스를 부르셨을 때만(밤·자동 넥스는 못 씀). 계획서 총괄관리자_기록금융거래_답안먼저_계획서_20261125.html D절
  { name: 'bank_note', description: '금융거래 시트에 넥스 답 적기(토큰 0, 세무사님이 넥스를 부르셨을 때만 — 「금융거래 여쭐 것 채워라」·/금융답·「💰 금융거래」 창 「🤖 넥스로 채우기」, 그리고 같은 뜻의 평소 말: 「금융거래_통합 파일(시트)에서 확인·결정할 사항을 네가 보완하라」·「노란 칸 채워라」·「정하실 것 답해 둬라」·「금융 분석 마저 해라」 같은 말씀도 이 일이다(11-27 세무사님 「넥스에게 말로 시키는 것을 보완하라」), 금융분석을 업무지시로 맡은 팀도 쓴다. 사건 담당자는 스스로 채우지 않고 그 팀에 맡긴다) — 먼저 bank_merge로 검토 요약을 읽고(검토.여쭐것목록: 열쇠·무엇·지금답·누가·근거·곳), 사건 폴더의 지난 보고서(보고서 폴더 전부)·서류(가족관계증명서·사망진단서·계약서·차용증 등)를 읽은 뒤, 여쭐것목록을 차례대로 따라가 항목마다 answers:[{key(여쭐것목록의 열쇠 그대로), value(답 — 상속개시일은 2026-04-06 꼴, 상속인 확정(ask:heirs)은 상속인 이름들을 「 · 」로, 갈래는 상속인·상속인 아닌 가족·친척·특수관계 법인·세입자·임대인·매수인·매도인·공사·용역 업체·그 밖 거래처 중 하나, 짚을 곳 상태는 확인 전·소명 됨·소명 안 됨·해당 없음, 묶음 판단은 대여(채권 남음)·사전증여·생계비·가족비·경조비·자기 돈 왕복·정상 거래·미소명, 통장 글자 성격은 세금·병원비·생활비·장례비·경조비·가족비 등 — 피상속인 본인의 다른 계좌(지명·지점 이름으로 찍힌 종합금융 등)와 오간 돈이면 「안에서 옮김」으로 적는다: 그 줄은 §15 1년·2년 순인출 셈에서 빠진다(12-23)), basis(근거 서류·글 — 짧게)}]. 모르는 것은 적지 말고 묶어서 세무사님께 여쭌다. 열쇠를 직접 써도 됨(row:줄열쇠:성격|소명|메모 · rel:이름:갈래|관계 · want:받을자료 열쇠). 적은 답은 시트 그 칸에 보라 「넥스 · 」로 보이고 잠정으로 셈한다 — 세무사님 값(검정)이 있으면 보이지도 셈하지도 않고, 세무사님이 「여쭐 것」 탭 「확정」으로 확정하신다. ★확정(12-29): 세무사님이 「그 답 맞다, 확정해라」·「여쭐 것 다 확정」처럼 말씀하시면 confirm:[{key(여쭐것목록 열쇠), value(고쳐 말씀하신 답 — 그대로면 생략)}]과 said:true로 보낸다(시트의 확정 네모와 같음). 말씀 없이 넥스 판단으로 확정하지 않는다. value를 비워 보내면 그 넥스 답을 거둔다. 옛 칸: natures[{text, nature}]·people[{name, lane, relation, basis}]·notes[{key, note}](거래 줄 메모 칸에 보라). 쓴 뒤 그 사건 분석을 바로 다시 셈한다. ★거래장 고치기(12-25) — 세무사님이 「○○은 지점 이름이다」·「그 돈은 병원비다」·「△△는 큰아들 아내다」처럼 바로잡으시면 answers가 아니라 fixes로 적는다: fixes:[{kind:branch(은행 지점 이름 — text)|self(피상속인 본인 — name)|person(사람 — name, lane, relation)|family(누구 일가 — name, of, of 비우면 뺌)|who_all(그 글자 거래 모두 누구 — text, who)|why_all(그 사람 거래 모두 왜 — name, why)|rows(몇 줄만 — keys, who, why)|base(field: deceased·death_date·big, value)|word(낱말표 — text, nature(비우면 기관 이름), dir, all:true면 모든 사건)|flow(돈 흐름 추정 — keys, who, why, because, meaning, check: 세무사님께 확인할 것 한 줄)}], said:true(세무사님이 말씀하신 것)/생략(넥스 판단 — 세무사님 고침이 이김). 되돌리기는 undo:[id]. 답에 바뀐 줄 수와 금액이 온다 — 그대로 전한다. 이미 고치신 목록은 bank_merge의 거래장고침.',
    input_schema: { type: 'object', properties: { caseId: { type: 'string' }, answers: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' }, basis: { type: 'string' } } } }, confirm: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, value: { type: 'string' } } } }, natures: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, nature: { type: 'string' } } } }, people: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, lane: { type: 'string' }, relation: { type: 'string' }, basis: { type: 'string' } } } }, notes: { type: 'array', items: { type: 'object', properties: { key: { type: 'string' }, note: { type: 'string' } } } }, fixes: { type: 'array', items: { type: 'object', properties: { kind: { type: 'string', enum: ['branch', 'self', 'person', 'family', 'who_all', 'why_all', 'rows', 'base', 'word', 'flow'] }, text: { type: 'string' }, name: { type: 'string' }, lane: { type: 'string' }, relation: { type: 'string' }, of: { type: 'string' }, who: { type: 'string' }, why: { type: 'string' }, field: { type: 'string' }, value: { type: 'string' }, keys: { type: 'array', items: { type: 'string' } }, nature: { type: 'string' }, dir: { type: 'string', enum: ['in', 'out'] }, all: { type: 'boolean' }, because: { type: 'string' }, meaning: { type: 'string' }, check: { type: 'string' } } } }, undo: { type: 'array', items: { type: 'string' } }, said: { type: 'boolean' } }, required: ['caseId'] } },
];
// [2026.10.19] 지침 초안(maps/작업지시AI_지침초안.md A절)을 그대로 — 블라인드 모의 3건으로 고친 판, 약 3,800자

// [2026.10.19 5번] 조정지역 이력표 스위치 — 처음엔 세무사님 확인 전이라 false(재현기 재기에서만 true)였다.
// [2026.10.20] 운영에서 켬 — 세무사님 "조정대상지역은 사용하려고 만든 것이니 ai가 사용하게 해야 한다". '확인 필요'는 판정하지 않고 빈 칸(질문)으로 남는다
var CASEPROC_AI_ADJ_TRIAL_ = true;
// =========================================================
// [2026.10.19 5번 — AI 지휘 운영 흐름] 세무사님 결정(원문): "그렇다면 이번에 지휘권을 ai에게 넘기는 것으로 하자. 어차피 가야할 방향이다"
//  "이 사건 처리하자"의 기본 동작:
//   1) GAS 입구가 상수 한 바퀴(사건파악 → 증빙 읽기·나누기·보정 → 칸 채우기 반복)를 돈다 — 지금 ⚡ 처리 그대로, 토큰 0.
//   2) 그 결과에서 AI 자리(caseProcAiVarSpots_)를 센다(step 'spots'). AI 자리가 없으면 AI를 부르지 않고 계산·저장으로 끝(0원).
//   3) AI 자리가 있으면 지휘 AI(DEFAULT_MODEL)가 도구(AiLead.js CASEPROC_AI_TOOLS_ + 좁은 판단 두 개)를 부려 판단한다(step 'turn',
//      화면이 차례마다 부름 — 한 번 부를 때 모델 한 번 + 그 차례의 도구 실행, Apps Script 6분 한도 안).
//   4) 끝나면 화면이 칸 채우기를 한 번 더 돌려 AI가 넣은 값을 보이고, 계산·서식·저장·검토서·현황표는 지금 ⚡ 처리 그대로.
//  세무사님이 정한 세부(결정표 ① 5번 추천 채택):
//   · 비용 상한: 단순·일반 신고 1,000원, 절세·불복(경정·해명·조사 포함) 5,000원. 최고급 모델(Fable)은 쓰기 전 여쭘(자동으로 안 씀)
//   · AI가 "확실"이라 한 판단은 넣고 🤖 표시와 근거(출처 칸). 시가·관계처럼 세액이 크게 갈리는 칸은 세무사님 답으로만
//   · 좁은 판단은 저가 AI(Haiku 5.5 — quick_judge), 어려운 판단만 상위(HIGH_MODEL — ask_higher), 사건 전체 판단은 지휘 AI
//   · 질문은 계산을 막는 것만 바로(urgent), 나머지는 끝에 모아서
//   · 주민번호 뒷자리·계좌·전화 가림(caseProcAiMask_) · 되돌리기 어려운 일은 ▶실행 카드(도구가 없음 — 보고에 적게 함)
//   · 규칙 승격은 처음 보는 사건 2건 이상 확인 뒤(이 파일은 판단 기록만 남김 — _사건처리AI판단기록.json)
//  예비 경로: "GAS 순서로 처리" 말·단추, AI 오류·비용 상한·바퀴 한도면 화면이 그 자리에서 지금 GAS 순서로 이어간다.
//  모델 표는 Code.js MODEL_CONFIG. 도구 강제 지정(tool_choice)은 최신 모델에서 400이라 쓰지 않는다.
// [2026.10.22 넥스가 주인 — 위 1)~4) 순서를 바꿈] 세무사님 원문: "가급적 ai없이 돌아가는 gas를 원하는 거지. 최상위 ai가 도구로 사용하는 것이 gas인 것이다"
//  / "이런 방향이 맞다고 이미 말했는데, 아직까지 이러고 있는 것이 말이 되나?" (공통원칙 1절 정리 10-22)
//  이제 "이 사건 처리하자"는 넥스가 먼저 받는다(step 'turn' 0바퀴). 넥스가 gas_run(GAS 한 바퀴 — 사건파악·서류 읽기·나누기·보정·칸 채우기·교차검증,
//  AI 없이 0원, 다시 읽기 없음)을 부르면 화면이 그 도구를 실행해 결과(GAS가 못 푼 자리)를 넥스에게 돌려준다. 넥스가 판단·질문하고 끝내면
//  화면이 계산·서식·저장·검토서를 한다. "판단할 자리 없으면 AI 안 부름" 관문(3-1)과 GAS 안의 저비용 AI 자동 판단은 쓰지 않는다(GAS가 못 푼 것은 넥스에게).
// [2026.10.31 정리] 위 1)~4)의 단계(step spots·turn·finish)와 gas_run·gas_finish 묶음은 모두 없어졌다(세무사님 "gas로 처리라는 말 자체가 말도 안되는 소리다").
//  지금 이 파일은 넥스 사건 대화가 쓰는 도구 표(caseProcAiLiveTools_)·도구 실행(caseProcAiLiveExec_)·넥스 채팅 연결(nxCaseChat*)이다.
// =========================================================
var CASEPROC_AI_CLIENT_TOOLS_ = []; // [2026.10.31 묶음 해체] 화면이 대신 돌리던 묶음 도구(gas_run 한 바퀴·gas_finish 마무리)는 없앴다 — 넥스 도구는 모두 서버가 바로 실행(화면 단추와 같은 입구)
// 중간·높음 모델은 Code.js DEFAULT_MODEL·HIGH_MODEL(2026-12-30 이름을 한곳으로)
var CASEPROC_AI_LIGHT_MODEL_ = 'claude-haiku-5-5';
var CASEPROC_AI_KRW_ = 1400;
// ---------- 지휘 AI에게 주는 도구 — AiLead.js 도구 + 좁은 판단 둘. 운영에서 바뀌는 설명만 고친다 ----------
// [2026-12-25 바깥 프로그램 넥스 실무] 넥스가 부리는 바깥 프로그램 넷 — 위하고(기장)·양도코리아(양도·증여·상속 신고서)·홈택스(파일 검증까지)·위택스(신고 앞까지)
var NX_OUT_PROG_TOOLS_ = ['wehago', 'yangdo_korea', 'hometax', 'wetax', 'filing_chain'];
// ============================================================
// [2026.10.29 넥스 하나 — 계획서 3판 5단계 "두 입구가 같은 도구 목록과 같은 지시문을 쓴다"]
// 세무사님 원문(10-29): "이 문제는 종전에 해결한다고 하지 않았던가? 또 사기친것인가?" — 20:47 "계획서 3판을 모두 만들었습니다"라고
//  보고했으나 사건 처리 입구는 여전히 따로 짠 도구 22개·비용 상한·"짧게"였다. 이제 🤖 넥스로 처리·"이 사건 처리하자"도 대화창 넥스
//  (callClaude) 하나가 맡는다 — 대화창 도구 전부 + 아래 사건 도구. 사건 도구 실행은 지휘 실행기(caseProcAiLiveExec_)를 그대로 쓰고,
//  [2026.10.31] 넥스 사건 도구는 모두 서버가 바로 실행한다(예전 gas_run·gas_finish를 화면이 돌리던 clientAction case_gas는 없앰).
// ============================================================
// 대화창에 이미 같은 일을 하는 도구가 있거나 대화창에서 뜻이 없는 것 — ask_user(질문은 case_ledger do=ask + 채팅으로 묶어 여쭘)·save_draft(화면 마무리 전용)
// [2026.10.30 1단계 길 정리] 서류 읽기는 file_read(원문) + doc_facts(GAS 정리값) 한 길 — doc_view는 같은 글자 기억을 앞 3천 자만 주고 서류 종류를 GAS 규칙으로 다시 정해
//  의뢰서를 "대출잔액증명서"로 보이게 했다(10-29 운영 시험). 도구 부족 신고는 대화창 report_capability_gap 한 길(사건 연결 땐 사건처리 빠진 도구 기록에도 함께 — Code.js)
// [2026.11.04 한 길] 세무사님 "당장 고치고 … 재발방지대책" — 값을 넣는 길은 case_ledger 하나(value_set 뺌), 계산은 case_ledger do=calc·calc_scenario·calculate_*(tax_calc 뺌). 같은 일에 길이 둘이면 규칙이 어긋난다(넥스_일하는방식_전면재검토_20261104)
var NX_CASE_CHAT_SKIP_ = ['case_ledger', 'list_business_managers', 'load_business_manager', 'search_tax_items', 'read_tax_item']; // [2026.11.11] 옛 도구 이름(ask_user·value_set·tax_calc·doc_view·doc_text·save_draft·report_tool_gap)은 정의 자체를 지워 여기서 뺌
// [2026.10.30 1단계 보고서 한 길] ✍문서작성 탭의 서버 기능 다섯 가지를 넥스도 쓰게 — 공통원칙 "세무사님만 할 수 있는 화면 동작이 있으면 넥스 대행이 덜 된 것"
//  (쟁점 문단 라이브러리·적용 조문 원문 부록·사건 서류 값·보고서 틀·슬라이드 자문보고서). 화면과 같은 서버 함수를 부른다(토큰 0)
var NX_CASE_REPORT_TOOL_ = { name: 'report_parts', description: '보고서 재료(토큰 0, 보고서 탭과 같은 기능): do=template(label: 보고서 틀 이름 — 자문보고서·종합검토서·개별검토서·불복청구서·조사의견서·소명서·경정청구서·요약보고서·진행보고서·검토조서·신고보고서·번역서) 틀 본문 / do=paragraphs 쟁점 문단 라이브러리 목록(세무사님이 다듬은 표준 문단 — 맞는 문단을 가져다 빈칸만 채운다) / do=statutes(laws:[{lawName, articleNo}]) 적용 조문 원문 부록 / do=docfacts 사건 서류 정리 값(문단 빈칸용) / do=slides 슬라이드 자문보고서 틀을 사건 폴더에 만듦 / do=reviewnotes 장부의 추정·받을 증빙·보류 줄과 보류·받을 예정 질문(종합검토서 "확인 필요 사항"에 옮길 것 — 세무사님 보고서 탭 새 종합검토서와 같은 입구). 보고서 본문은 save_file_to_folder로 .md로 저장하면 (정식 이름·자리 — 세무사님 "모든 보고서는 보고서명 정식 명명규칙에 따르도록": 보고서는 reportKind(종류)·reportDetail(세부명칭)을 주면 GAS가 정식 이름 <보고서명칭_세부명칭>(사건명·고객명·날짜 넣지 않음)으로 사건 폴더 「보고서」에 저장한다. 내부보고서=종합검토서·개별검토서(세부명칭 필수, 사무소 안 문서), 외부보고서=자문보고서·신고보고서·진행보고서·요약보고서·검토조서·불복청구서·번역서(고객·세무서에 내는 문서 — 고객 창구에는 발행한 .html만 보인다). 다른 이름을 주면 GAS가 정식 이름으로 바꿔 저장하고 알려 준다. 어디에 무슨 이름으로 저장됐는지는 결과의 name·folderPath 그대로 말한다) 자문 장부 보고서 칸에 저절로 적힌다. 쓰기 전에 job_lookup kind=reports(search)로 사무소 기존 보고서 1~2개를 본보기로 읽는다.',
  input_schema: { type: 'object', properties: { do: { type: 'string', enum: ['template', 'paragraphs', 'statutes', 'docfacts', 'reviewnotes', 'slides'] }, label: { type: 'string' }, laws: { type: 'array', items: { type: 'object', properties: { lawName: { type: 'string' }, articleNo: { type: 'string' } } } } }, required: ['do'] } };
// =========================================================
// [2026.10.19 5번 — AI 지휘의 세 겹과 GAS 고도화 고리] 세무사님 조건(원문):
//  "하지만 내가 처음에 이것을 경계했던 이유는 그렇게 되면 gas를 고도화하지 않고 종전의 work와 같아질 우려때문이었다.
//   gas를 고도화했고 계속하여 고도화하는 방안이 가미된다면 지금 그렇게 해도 될 것 같다"
//  "세겹으로하고 ai지휘를 켠다"
//  ── 세 겹 ──
//   ① 미리 정한 기준(GAS, 0원): 쟁점 종류(주제)로 길을 나눈다 — 표는 설정값(스크립트 속성 AI_ROUTE_TABLE, JSON 배열)이라 코드 수정 없이 바꿈.
//      서류 한두 장 안에서 끝나고 세액 영향이 작은 것(판독·날짜 고르기·중복·서류 종류·값 고르기) → 저비용(Haiku·제미니)
//      여러 서류·거래를 엮거나 세액이 크게 갈리는 것(사건분류·특수관계 정황·돈 흐름 성격·사전증여 성격·시가·주택 여부) → 총괄(지휘) AI
//   ② 올려보내기: 저비용 AI는 답·sure·"묶음만으로 모자란 정보"(need)를 돌려준다. 불확실·모자라면 GAS가 총괄로 올리고, 총괄도 서류로 못 정하면 세무사님 질문.
//      저비용 전송부는 2번 교차검증의 cxCallAi_(쟁점 묶음만·보내기 직전 가림·6시간 캐시) — 스크립트 속성 CX_AI_AUTO="켜기"일 때만 보냄(AI 지휘 반영 때 함께 켬).
//   ③ 기록으로 고치기: 주제별 "세무사님이 고친 비율"·"총괄 답이 늘 같은 비율"을 주간 점검표에 — 내리기·올리기 후보는 사람이 승인.
//  ── GAS 고도화 다섯 가지 ──
//   ① 판단 기록: 판단마다 칸·근거 서류·쪽·값·모델·비용·세무사님이 고쳤는지 — 2번 틀(유료질문 기록 kind 'cx' + sv.cxAi.applied → cxLogUserFix_)을 그대로 이어 씀
//   ② 주간 점검표(토큰 0): 되풀이되는 AI 판단 → "GAS 규칙 후보"(처음 보는 사건 2건 이상에서 맞은 것만) — 개선후보 보고서(buildImprovementReport_ → 월요일 루틴 PR → 「수정 반영」)에 실림
//   ③ 빠진 도구: AI가 도구로 못 한 일(원문을 직접 뒤지려 함·손계산·도구 부족 신고) → _사건처리빠진도구.json → 점검표
//   ④ AI의 서류 접근은 GAS 도구로만(글자인식 기억 대조·사실 목록·쟁점 묶음) — 폴더 통째 읽기(docs_read)·원문 직접 읽기(doc_text)는 지휘 AI에게 주지 않음
//   ⑤ 매주 숫자: AI 없이 끝난 사건 비율↑, 사건당 AI 판단 수·비용↓, 규칙으로 옮긴 판단 수, 새로 만든 도구 수 — 두 주 연속 멈추면 경고
// =========================================================
var CASEPROC_AI_ROUTE_DEFAULT_ = [
  // 위에서부터 처음 맞는 줄. re는 쟁점 id·종류·칸 이름·질문 글에 대고 본다
  { topic: '사건분류', route: 'lead', re: '^ov:사건분류|^cls:|사건분류|1세대1주택|일시적 ?2주택|비과세|중과|감면|특례' }, // 맨 위 — 사건분류 질문 글에 '가족관계' 같은 낱말이 있어도 사건분류로
  { topic: '특수관계', route: 'lead', re: '특수관계|관계인지|buyerrel|buyer\\.relation|donorRelation|giftRelation|양수인관계|이월과세관계|가족관계' },
  { topic: '돈흐름', route: 'lead', re: '무슨 돈|^money:|이체 성격|송금 성격|돈 흐름|대여|차용|자금출처' },
  { topic: '사전증여', route: 'lead', re: '사전증여|10년 ?(내|이내)|합산|재차증여' },
  { topic: '시가평가', route: 'lead', re: '시가|relfmv|평가액|감정가|매매사례|유사사례|보충적 평가' },
  { topic: '주택여부', route: 'lead', re: '주택 여부|과세대상 구분|assetType|오피스텔|용도' },
  { topic: '서류종류', route: 'light', re: '처음 보는 서류|^doc:' },
  { topic: '판독', route: 'light', re: '판독|^cxt:|모순|regNo|주민등록번호' },
  { topic: '중복', route: 'light', re: '중복|사본|같은 서류' },
  { topic: '같은지', route: 'light', re: '같은지|표기|같은 사람|주소 표기' },
  { topic: '날짜고르기', route: 'light', re: '일자|날짜|[Dd]ate|취득일|양도일|잔금|증여일|접수일' },
  { topic: '값고르기', route: 'light', re: '값고르기|어긋남|서류끼리 다름|금액' }
];
// 대리의 글(String(함수))은 진짜 함수 글로 — 이음매 점검이 함수 글 속 낱말을 본다
(function () { var g = typeof globalThis !== "undefined" ? globalThis : this; Object.keys(LAZY_NAMES_).forEach(function (m) { LAZY_NAMES_[m].forEach(function (n) { var f = g[n]; if (typeof f === "function") f.toString = function () { return lazyFn_(m, n).toString(); }; }); }); })();
