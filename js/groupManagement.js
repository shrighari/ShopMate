/* Renders group membership and handles invitations, roles, and leaving. */
redirectIfLoggedOut();
const pendingInviteList = document.getElementById("pendingInviteList");
const readOnlyBanner = document.getElementById("readOnlyBanner");
const bottomSheetContent = document.getElementById("bottomSheetContent");
/* Initialize */
function initializeGroupManagement() {
  if (ensureGroupColorsForCurrentUser()) {
    saveAppState();
  }
  const groupContainer = document.getElementById("groupManagementContainer");
  [groupContainer, bottomSheetContent].forEach(function (container) {
    if (container && !container.dataset.safeGroupActionsBound) {
      container.dataset.safeGroupActionsBound = "true";
      container.addEventListener("click", handleGroupManagementAction);
      container.addEventListener("change", handleGroupManagementChange);
    }
  });
  renderGroupAccordion();
  setupPermissions();
}

/* Handle actions using data attributes instead of interpolated inline JavaScript. */
function handleGroupManagementAction(event) {
  const actionElement = event.target.closest("[data-group-action]");
  if (!actionElement) {
    return;
  }

  const groupName = actionElement.dataset.groupName;
  const memberId = actionElement.dataset.memberId;
  event.stopPropagation();

  switch (actionElement.dataset.groupAction) {
    case "toggle":
      toggleGroupAccordion(actionElement);
      break;
    case "member-actions":
      openMemberActions(memberId, groupName);
      break;
    case "invite-actions":
      openInviteActions(actionElement.dataset.invitationId);
      break;
    case "send-invitation":
      if (!canManageGroup(groupName)) return;
      appState.activeGroup = groupName;
      renderInviteMemberForm();
      break;
    case "leave-group":
      appState.activeGroup = groupName;
      openLeaveGroupDialog();
      break;
    case "make-admin":
      appState.activeGroup = groupName;
      makeAdmin(memberId, groupName);
      break;
    case "remove-member":
      appState.activeGroup = groupName;
      openRemoveMemberDialog(memberId);
      break;
    case "save-budget-period":
      saveGroupBudgetPeriod(groupName, actionElement);
      break;
    case "export-budget-pdf":
      exportBudgetPeriodPdf(groupName, actionElement);
      break;
  }
}

/* Switch the report picker between calendar months and Monday-based ISO weeks. */
function handleGroupManagementChange(event) {
  const periodSelect = event.target.closest("[data-budget-period-select]");
  const tools = (periodSelect || event.target.closest("[data-budget-report-period]"))?.closest(".groupBudgetTools");
  if (!tools) return;
  const reportInput = tools.querySelector("[data-budget-report-period]");
  const currentType = tools.querySelector("[data-budget-period-select]")?.value || "monthly";
  if (periodSelect && reportInput) {
    reportInput.type = "date";
    reportInput.value = getBudgetPeriodInputValue(new Date());
  }
  updateBudgetReportPeriodPreview(tools, currentType);
}

/* Show the complete week or month represented by the selected date. */
function updateBudgetReportPeriodPreview(tools, periodType) {
  const input = tools?.querySelector("[data-budget-report-period]");
  const preview = tools?.querySelector("[data-budget-period-preview]");
  const range = getBudgetPeriodRangeFromInput(input?.value, periodType);
  if (!preview || !range) return;
  if (periodType === "monthly") {
    preview.textContent = range.start.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    return;
  }
  const lastDate = new Date(range.end);
  lastDate.setDate(lastDate.getDate() - 1);
  preview.textContent = `${range.start.toLocaleDateString()} – ${lastDate.toLocaleDateString()}`;
}
/* Render Group Accordion */
function renderGroupAccordion() {
  const container = document.getElementById("groupManagementContainer");
  container.innerHTML = "";
  getCurrentUserGroups().forEach(function (groupName) {
    const categories = appState.groups[groupName] || [];
    const members =
      appState.groupMembers && appState.groupMembers[groupName]
        ? appState.groupMembers[groupName]
        : [];
    const pendingInvitations = (appState.pendingInvitations || []).filter(
      function (invitation) {
        return (
          invitation.groupName === groupName && invitation.status === "pending"
        );
      },
    );
    container.innerHTML += `
      <div class="groupAccordionCard">
        <button
          class="groupAccordionHeader"
          data-group-action="toggle"
          data-group-name="${escapeHtml(groupName)}"
        >
          <div>
            <h3 class="groupAccordionTitle">
              ${renderGroupNameWithColor(groupName)}
            </h3>
            <p class="groupAccordionSubtitle">
              ${members.length} ${t("groupManagement.members")} •
              ${categories.length} ${t("groupManagement.categories")}
            </p>
          </div>
          <span class="accordionIcon">
            <img
              src="${getIconPath("navigation", "expand")}"
              class="icon actionIcon"
              alt=""
            >
          </span>
        </button>
        <div class="
            groupAccordionBody
            hidden
          ">
          <h4 class="groupSectionTitle">
            ${t("groupManagement.members")}
          </h4>
          ${
            members.length === 0
              ? `
                <p class="emptyStateText">
                  ${t("groupManagement.noMembers")}
                </p>
              `
              : members
                  .map(function (member) {
                    return `
                      <div class="groupMemberRow">
                        <div class="groupMemberInformation">
                          <div class="groupMemberName">
                            ${escapeHtml(member.name)}
                          </div>
                          <div
                            class="
                              groupMemberRole
                              ${
                                member.role === "admin"
                                  ? "memberRoleAdmin"
                                  : "memberRoleMember"
                              }
                            "
                          >
                            ${
                              member.role === "admin"
                                ? t("groupManagement.admin")
                                : t("groupManagement.member")
                            }
                          </div>
                        </div>
                        ${
                          canManageGroup(groupName) && member.id !== getCurrentUser().id
                            ? `
                              <button
                                class="groupMoreButton"
                                data-group-action="member-actions"
                                data-group-name="${escapeHtml(groupName)}"
                                data-member-id="${escapeHtml(member.id)}"
                              >
                                <img
                                  src="${getIconPath("navigation", "more")}"
                                  class="icon actionIcon"
                                  alt="${t("common.more")}"
                                >
                              </button>
                            `
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")
          }
          <hr class="groupDivider">
          <h4 class="groupSectionTitle">
            ${t("groupManagement.pendingInvitations")}
          </h4>
          ${
            pendingInvitations.length === 0
              ? `
                <div class="emptyPendingInvitationState">
                  <div class="emptyStateTitle">
                    ${t("groupManagement.noPendingInvitations")}
                  </div>
                  <div class="emptyStateSubtitle">
                    ${t("groupManagement.inviteMembersToCollaborate")}
                  </div>
                </div>
              `
              : pendingInvitations
                  .map(function (invitation) {
                    return `
                      <div class="groupInviteRow">
                        <div class="groupInviteInformation">
                          <div class="groupMemberName">
                            ${escapeHtml(invitation.email)}
                          </div>
                          <div class="groupMemberRole">
                            ${
                              new Date(invitation.expiresAt) < new Date()
                                ? t("groupManagement.expired")
                                : `${t("groupManagement.invited")} ${new Date(
                                    invitation.invitedAt,
                                  ).toLocaleDateString("en-GB")}`
                            }
                          </div>
                        </div>
                        ${
                          canManageGroup(groupName)
                            ? `<button
                                class="groupMoreButton"
                                data-group-action="invite-actions"
                                data-invitation-id="${escapeHtml(invitation.id)}"
                              >
                                <img
                                  src="${getIconPath("navigation", "more")}"
                                  class="icon actionIcon"
                                  alt="${t("common.more")}"
                                >
                              </button>`
                            : ""
                        }
                      </div>
                    `;
                  })
                  .join("")
          }
          ${canManageBudget(groupName) ? renderGroupBudgetTools(groupName) : ""}
          ${
            canManageGroup(groupName)
              ? `<button
                  class="primaryButton"
                  data-group-action="send-invitation"
                  data-group-name="${escapeHtml(groupName)}"
                >
                  ${t("groupManagement.sendInvitation")}
                </button>`
              : ""
          }
          <button
            class="secondaryButton"
            data-group-action="leave-group"
            data-group-name="${escapeHtml(groupName)}"
          >
            ${t("groupManagement.leaveGroup")}
          </button>
        </div>
      </div>
    `;
  });
}

/* Render admin-only budget-cycle and historical PDF export controls for this group. */
function renderGroupBudgetTools(groupName) {
  const periodType = getBudgetPeriodType(groupName);
  ensureBudgetPeriodSnapshot(groupName, periodType);
  const budget = appState.budgets?.groupBudgets?.[groupName] || {};
  const range = getBudgetPeriodRange(new Date(), periodType);
  const lastDate = new Date(range.end);
  lastDate.setDate(lastDate.getDate() - 1);
  const currentPeriodLabel = periodType === "monthly"
    ? range.start.toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : `${range.start.toLocaleDateString()} – ${lastDate.toLocaleDateString()}`;
  return `
    <section class="groupBudgetTools" aria-label="${t("groupManagement.budgetPeriodTitle")}">
      <hr class="groupDivider">
      <h4 class="groupSectionTitle">${t("groupManagement.budgetPeriodTitle")}</h4>
      <div class="formField">
        <label class="formLabel" for="budgetPeriod-${escapeHtml(groupName)}">${t("groupManagement.resetPeriod")}</label>
        <select class="bottomSheetInput" id="budgetPeriod-${escapeHtml(groupName)}" data-budget-period-select data-split-select>
          <option value="monthly" ${periodType === "monthly" ? "selected" : ""}>${t("item.monthly")}</option>
          <option value="weekly" ${periodType === "weekly" ? "selected" : ""}>${t("item.weekly")}</option>
        </select>
        <p class="groupBudgetHelpText">${t("groupManagement.budgetResetHelp")}</p>
      </div>
      <button class="primaryButton groupBudgetSaveButton" type="button" data-group-action="save-budget-period" data-group-name="${escapeHtml(groupName)}">${t("common.save")}</button>
      <div class="formField groupBudgetExportField">
        <label class="formLabel">${t("groupManagement.choosePeriodToExport")}</label>
        <input class="bottomSheetInput" type="date" max="${getBudgetPeriodInputValue(new Date())}" value="${getBudgetPeriodInputValue(new Date())}" data-budget-report-period>
        <p class="groupBudgetHelpText" data-budget-period-preview>${currentPeriodLabel}</p>
      </div>
      <button class="secondaryButton groupBudgetExportButton" type="button" data-group-action="export-budget-pdf" data-group-name="${escapeHtml(groupName)}">${t("groupManagement.exportBudgetPdf")}</button>
      <p class="groupBudgetHelpText">${t("groupManagement.pdfShareHelp")}</p>
    </section>
  `;
}

/* Save a group's weekly or monthly cycle and begin recording its period limits. */
function saveGroupBudgetPeriod(groupName, actionElement) {
  if (!canManageBudget(groupName)) return;
  const tools = actionElement.closest(".groupBudgetTools");
  const periodType = tools?.querySelector("[data-budget-period-select]")?.value;
  if (periodType !== "weekly" && periodType !== "monthly") return;
  if (!appState.budgets.groupBudgets) appState.budgets.groupBudgets = {};
  if (!appState.budgets.groupBudgets[groupName]) {
    appState.budgets.groupBudgets[groupName] = { monthlyLimit: null };
  }
  appState.budgets.groupBudgets[groupName].periodType = periodType;
  // BACKEND TODO: Persist this cadence and enforce the same calendar boundaries when budget data moves to SQL.
  updateCurrentBudgetPeriodSnapshot(groupName);
  saveAppState();
  showToast(t("groupManagement.budgetPeriodSaved"));
}

/* Build a period-specific budget report and open the device print flow to save/share it as PDF. */
function exportBudgetPeriodPdf(groupName, actionElement) {
  if (!canManageBudget(groupName)) return;
  const budget = appState.budgets.groupBudgets?.[groupName] || {};
  const periodType = budget.periodType === "weekly" ? "weekly" : "monthly";
  const tools = actionElement.closest(".groupBudgetTools");
  const input = tools?.querySelector("[data-budget-report-period]");
  const range = getBudgetPeriodRangeFromInput(input?.value, periodType);
  if (!range) {
    showToast(t("groupManagement.chooseValidReportPeriod"));
    return;
  }
  const periodKey = getBudgetPeriodKey(range.start, periodType);
  const currentRange = getBudgetPeriodRange(new Date(), periodType);
  if (range.start > currentRange.start) {
    showToast(t("groupManagement.chooseValidReportPeriod"));
    return;
  }
  const snapshot = budget.periodSnapshots?.[periodKey] ||
    (periodKey === getBudgetPeriodKey(new Date(), periodType)
      ? ensureBudgetPeriodSnapshot(groupName, periodType)
      : null);
  const groupSpent = calculateGroupBudget(groupName, range.start, range.end);
  const groupLimit = snapshot?.limit ?? null;
  const groupHasLimit = groupLimit !== null && Number(groupLimit) > 0;
  const groupRemaining = groupHasLimit ? Math.max(Number(groupLimit) - groupSpent, 0) : null;
  const categories = appState.groups?.[groupName] || [];
  const categoryRows = categories.map(function (category) {
    const spent = calculateCategoryBudgetSpent(groupName, category.name, range.start, range.end);
    const categoryLimit = snapshot && Object.prototype.hasOwnProperty.call(snapshot.categoryLimits || {}, category.name)
      ? snapshot.categoryLimits[category.name]
      : null;
    const remaining = categoryLimit === null || categoryLimit === undefined || Number(categoryLimit) <= 0
      ? null
      : Math.max(Number(categoryLimit) - spent, 0);
    return { name: category.name, spent, limit: categoryLimit, remaining };
  });
  const lastDate = new Date(range.end);
  lastDate.setDate(lastDate.getDate() - 1);
  const periodLabel = periodType === "monthly"
    ? range.start.toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : `${range.start.toLocaleDateString()} – ${lastDate.toLocaleDateString()}`;
  const money = (amount) => `${getCurrencySymbol()} ${Number(amount).toLocaleString()}`;
  const notRecorded = t("groupManagement.budgetLimitNotRecorded");
  const notSet = t("dashboard.notSet");
  // The browser print flow keeps all app languages and device fonts intact, then lets users save/share the PDF.
  const reportWindow = window.open("", "_blank");
  if (!reportWindow) {
    showToast(t("groupManagement.allowReportPopup"));
    return;
  }
  const rows = categoryRows.map(function (row) {
    const limitLabel = !snapshot
      ? notRecorded
      : row.limit === null || row.limit === undefined || Number(row.limit) <= 0
        ? notSet
        : money(row.limit);
    return `<tr><td>${escapeHtml(row.name)}</td><td>${escapeHtml(limitLabel)}</td><td>${money(row.spent)}</td><td>${row.remaining === null ? "—" : money(row.remaining)}</td></tr>`;
  }).join("");
  reportWindow.document.open();
  reportWindow.document.write(`<!doctype html><html lang="${escapeHtml(getCurrentLanguageCode())}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(t("groupManagement.budgetReportTitle"))}</title><style>
    *{box-sizing:border-box}body{margin:0;padding:32px;color:#172b3c;font:15px/1.5 Arial,sans-serif;background:#fff}.report{max-width:850px;margin:auto}.brand{color:#087d9e;font-size:14px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.report h1{margin:8px 0 4px;font-size:28px}.period{margin:0 0 24px;color:#596b7c}.summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:24px}.metric{padding:16px;border:1px solid #d9e2e9;border-radius:14px;background:#f3f8fa}.metric span{display:block;color:#64748b;font-size:13px}.metric strong{display:block;margin-top:4px;font-size:19px}table{width:100%;border-collapse:collapse}th,td{padding:11px 8px;border-bottom:1px solid #d9e2e9;text-align:left;overflow-wrap:anywhere}th{color:#496174;font-size:12px;text-transform:uppercase}.notice{margin-top:18px;color:#64748b;font-size:12px}@media(max-width:540px){body{padding:20px 14px}.summary{grid-template-columns:1fr}.report h1{font-size:24px}}@media print{body{padding:0}.metric{break-inside:avoid}tr{break-inside:avoid}}
    </style></head><body><main class="report"><div class="brand">ShopMate</div><h1>${escapeHtml(t("groupManagement.budgetReportTitle"))}</h1><p class="period">${escapeHtml(groupName)} · ${escapeHtml(periodLabel)}</p><section class="summary"><div class="metric"><span>${escapeHtml(t("dashboard.allocated"))}</span><strong>${!snapshot ? escapeHtml(notRecorded) : groupHasLimit ? money(groupLimit) : escapeHtml(t("dashboard.unlimited"))}</strong></div><div class="metric"><span>${escapeHtml(t("dashboard.spent"))}</span><strong>${money(groupSpent)}</strong></div><div class="metric"><span>${escapeHtml(t("dashboard.remaining"))}</span><strong>${groupRemaining === null ? "—" : money(groupRemaining)}</strong></div></section><table><thead><tr><th>${escapeHtml(t("category.category"))}</th><th>${escapeHtml(t("dashboard.budget"))}</th><th>${escapeHtml(t("dashboard.spent"))}</th><th>${escapeHtml(t("dashboard.remaining"))}</th></tr></thead><tbody>${rows}</tbody></table>${snapshot ? "" : `<p class="notice">${escapeHtml(notRecorded)}</p>`}</main><script>window.addEventListener('load',function(){setTimeout(function(){window.print()},300)});</script></body></html>`);
  reportWindow.document.close();
}
/* Toggle Group Accordion */
function toggleGroupAccordion(header) {
  const card = header.closest(".groupAccordionCard");
  if (!card) {
    return;
  }
  const body = card.querySelector(".groupAccordionBody");
  const icon = card.querySelector(".accordionIcon");
  if (!body || !icon) {
    return;
  }
  const isHidden = body.classList.contains("hidden");
  document.querySelectorAll(".groupAccordionBody").forEach(function (item) {
    item.classList.add("hidden");
  });
  document.querySelectorAll(".accordionIcon").forEach(function (item) {
    item.innerHTML = `
      <img
        src="${getIconPath("navigation", "expand")}"
        class="icon actionIcon"
        alt=""
      >
    `;
  });
  if (isHidden) {
    body.classList.remove("hidden");
    icon.innerHTML = `
      <img
        src="${getIconPath("navigation", "collapse")}"
        class="icon actionIcon"
        alt=""
      >
    `;
  }
}
/* Permissions */
function setupPermissions() {
  const currentUser = getCurrentUser();
  if (!currentUser) {
    return;
  }
  const currentMember = getCurrentMember();
  if (!currentMember) {
    return;
  }
  if (currentMember.role !== "admin") {
    readOnlyBanner.classList.remove("hidden");
  } else {
    readOnlyBanner.classList.add("hidden");
  }
}
/* Open Invite Actions */
function openInviteActions(invitationId) {
  const invitation = (appState.pendingInvitations || []).find(
    function (invitation) {
      return invitation.id === invitationId;
    },
  );
  if (!invitation) {
    return;
  }
  if (!canManageGroup(invitation.groupName)) return;
  bottomSheetContent.innerHTML = `
    <div class="bottomSheetHeader">
      <h2>
        ${t("groupManagement.pendingInvitation")}
      </h2>
      <button
        class="closeButton"
        onclick="closeBottomSheet()"
      >
        <img
          src="${getIconPath("navigation", "close")}"
          class="icon actionIcon"
          alt="${t("common.close")}"
        >
      </button>
    </div>
    <div class="bottomSheetBody">
      <div class="formField">
        <label class="formLabel">
          ${t("groupManagement.emailAddress")}
        </label>
        <div class="bottomSheetStaticValue">
          ${escapeHtml(invitation.email)}
        </div>
      </div>
      <div class="formField">
        <label class="formLabel">
          ${t("groupManagement.invitedOn")}
        </label>
        <div class="bottomSheetStaticValue">
          ${new Date(invitation.invitedAt).toLocaleDateString("en-GB")}
        </div>
      </div>
      <div class="bottomSheetButtonRow">
        <button
          class="secondaryButton"
          onclick="resendInvitation('${invitation.id}')"
        >
          ${t("groupManagement.resend")}
        </button>
        <button
          class="bottomSheetDeleteButton"
          onclick="cancelInvitation('${invitation.id}')"
        >
          ${t("groupManagement.cancelInvitation")}
        </button>
      </div>
    </div>
  `;
  openBottomSheet();
}
/* Resend Invitation */
function resendInvitation(invitationId) {
  const invitation = (appState.pendingInvitations || []).find(
    function (entry) {
      return entry.id === invitationId;
    },
  );
  if (!invitation || !canManageGroup(invitation.groupName)) {
    showDialog(
      t("common.permissionDenied"),
      t("groupManagement.onlyAdminsCanResend"),
    );
    return;
  }
  invitation.invitedAt = new Date().toISOString();
  invitation.expiresAt = new Date(
    Date.now() + 7 * 24 * 60 * 60 * 1000,
  ).toISOString();
  saveAppState();
  renderGroupAccordion();
  closeBottomSheet();
  showToast(t("groupManagement.invitationResent"));
  createNotification(
    "group",
    t("groupManagement.invitationResent"),
    t("groupManagement.invitationResentTo", {
      email: invitation.email,
    }),
    null,
    null,
    {
      titleKey: "groupManagement.invitationResent",
      messageKey: "groupManagement.invitationResentTo",
      params: {
        email: invitation.email,
      },
    },
  );
}
/* Cancel Invitation */
function cancelInvitation(invitationId) {
  const invitation = (appState.pendingInvitations || []).find(
    function (entry) {
      return entry.id === invitationId;
    },
  );
  if (!invitation || !canManageGroup(invitation.groupName)) return;
  showConfirmDialog(
    t("groupManagement.cancelInvitation"),
    t("groupManagement.confirmCancelInvitation"),
    function () {
      revokeInvite(invitationId);
    },
  );
}
/* Revoke Invitation */
function revokeInvite(invitationId) {
  const invitation = (appState.pendingInvitations || []).find(
    function (entry) {
      return entry.id === invitationId;
    },
  );
  if (!invitation || !canManageGroup(invitation.groupName)) {
    showDialog(
      t("common.permissionDenied"),
      t("groupManagement.onlyAdminsCanCancel"),
    );
    return;
  }
  appState.pendingInvitations = appState.pendingInvitations.filter(
    function (pendingInvitation) {
      return pendingInvitation.id !== invitationId;
    },
  );
  saveAppState();
  renderGroupAccordion();
  closeBottomSheet();
  showToast(t("groupManagement.invitationCancelled"));
  createNotification(
    "group",
    t("groupManagement.invitationCancelled"),
    t("groupManagement.invitationCancelledTo", {
      email: invitation.email,
    }),
    null,
    null,
    {
      titleKey: "groupManagement.invitationCancelled",
      messageKey: "groupManagement.invitationCancelledTo",
      params: {
        email: invitation.email,
      },
    },
  );
}
/* Member Actions */
function openMemberActions(memberId, groupName) {
  if (!canManageGroup(groupName)) {
    return;
  }

  const members =
    appState.groupMembers && appState.groupMembers[groupName]
      ? appState.groupMembers[groupName]
      : [];

  const member = members.find(function (member) {
    return member.id === memberId;
  });

  if (!member) {
    return;
  }

  bottomSheetContent.innerHTML = `
    <div class="bottomSheetHeader">
      <h2>
        ${escapeHtml(member.name)}
      </h2>

      <button
        class="closeButton"
        type="button"
        onclick="closeBottomSheet()"
      >
        <img
          src="${getIconPath("navigation", "close")}"
          class="icon actionIcon"
          alt="${t("common.close")}"
        >
      </button>
    </div>

    <div class="bottomSheetBody">
      ${
        member.role !== "admin"
          ? `
            <button
              class="bottomSheetActionButton"
              type="button"
              data-group-action="make-admin"
              data-member-id="${escapeHtml(member.id)}"
              data-group-name="${escapeHtml(groupName)}"
            >
              <img
                src="${getIconPath("features", "admin")}"
                class="icon featureIcon"
                alt=""
              >
              <span>
                ${t("groupManagement.makeAdmin")}
              </span>
            </button>
          `
          : ""
      }

      <button
        class="
          bottomSheetActionButton
          destructiveActionButton
        "
        type="button"
        data-group-action="remove-member"
        data-member-id="${escapeHtml(member.id)}"
        data-group-name="${escapeHtml(groupName)}"
      >
        <img
          src="${getIconPath("actions", "delete")}"
          class="icon actionIcon"
          alt=""
        >
        <span>
          ${t("groupManagement.removeMember")}
        </span>
      </button>
    </div>
  `;

  openBottomSheet();
}
/* Make Admin */
async function makeAdmin(memberId, groupName) {
  if (!canManageGroup(groupName)) {
    showDialog(
      t("common.permissionDenied"),
      t("groupManagement.onlyAdminsCanChangeRoles"),
    );
    return;
  }

  const members =
    appState.groupMembers && appState.groupMembers[groupName]
      ? appState.groupMembers[groupName]
      : [];

  const member = members.find(function (member) {
    return member.id === memberId;
  });

  if (!member) {
    return;
  }

  member.role = "admin";

  /*
    Backend
    PATCH
    /group/member/role
  */

  saveAppState();
  renderGroupAccordion();
  closeBottomSheet();

  showToast(t("groupManagement.memberPromoted"));

  createNotification(
    "group",
    t("groupManagement.memberPromotedTitle"),
    t("groupManagement.memberPromotedMessage", {
      name: member.name,
    }),
    null,
    null,
    {
      titleKey: "groupManagement.memberPromotedTitle",
      messageKey: "groupManagement.memberPromotedMessage",
      params: {
        name: member.name,
      },
    },
  );
}
/* Remove Dialog */
function openRemoveMemberDialog(memberId) {
  if (!canManageGroup(appState.activeGroup)) return;
  bottomSheetContent.innerHTML = `
    <div class="bottomSheetHeader">
      <h2>
        ${t("groupManagement.removeMember")}
      </h2>
      <button
        class="closeButton"
        onclick="closeBottomSheet()"
      >
        <img
          src="${getIconPath("navigation", "close")}"
          class="icon actionIcon"
          alt="${t("common.close")}"
        >
      </button>
    </div>
    <div class="bottomSheetBody">
      <p class="deleteMessage">
        ${t("groupManagement.confirmRemoveMember")}
      </p>
      <div class="bottomSheetButtonRow">
        <button
          class="secondaryButton"
          onclick="closeBottomSheet()"
        >
          ${t("common.cancel")}
        </button>
        <button
          class="bottomSheetDeleteButton"
          onclick="
            removeMember(
              '${memberId}'
            )
          "
        >
          ${t("common.remove")}
        </button>
      </div>
    </div>
  `;
}
/* Remove Member */
async function removeMember(memberId) {
  if (!canManageGroup(appState.activeGroup)) {
    showDialog(
      t("common.permissionDenied"),
      t("groupManagement.onlyAdminsCanRemoveMembers"),
    );
    return;
  }
  const members = getCurrentGroupMembers();
  const removedMember = members.find(function (member) {
    return member.id === memberId;
  });
  if (!removedMember) return;
  const adminCount = members.filter(function (member) {
    return member.role === "admin";
  }).length;
  if (removedMember.role === "admin" && adminCount <= 1) {
    showDialog(
      t("groupManagement.cannotLeaveGroup"),
      t("groupManagement.promoteAnotherAdmin"),
    );
    return;
  }
  appState.groupMembers[appState.activeGroup] = members.filter(
    function (member) {
      return member.id !== memberId;
    },
  );
  /*
    Backend
    DELETE
    /group/member
  */
  saveAppState();
  renderGroupAccordion();
  closeBottomSheet();
  showToast(t("groupManagement.memberRemoved"));
  if (removedMember) {
    createNotification(
      "group",
      t("groupManagement.memberRemovedTitle"),
      t("groupManagement.memberRemovedMessage", {
        name: removedMember.name,
      }),
      null,
      null,
      {
        titleKey: "groupManagement.memberRemovedTitle",
        messageKey: "groupManagement.memberRemovedMessage",
        params: {
          name: removedMember.name,
        },
      },
    );
  }
}
/* Invite Member Form */
function renderInviteMemberForm() {
  bottomSheetContent.innerHTML = `
    <div class="bottomSheetHeader">
      <h2>
        ${t("groupManagement.inviteMember")}
      </h2>
      <button
        class="closeButton"
        onclick="closeBottomSheet()"
      >
        <img
          src="${getIconPath("navigation", "close")}"
          class="icon actionIcon"
          alt="${t("common.close")}"
        >
      </button>
    </div>
    <div class="bottomSheetBody">
      <div class="formField">
        <label class="formLabel">
          ${t("groupManagement.emailAddress")}
        </label>
        <input
          id="inviteMemberEmail"
          type="email"
          class="bottomSheetInput"
          placeholder="${t("groupManagement.enterEmailAddress")}"
        >
      </div>
      <div class="formField">
        <label class="formLabel">
          ${t("groupManagement.role")}
        </label>
        <select
          id="inviteMemberRole"
          class="bottomSheetInput"
        >
          <option value="member">
            ${t("groupManagement.member")}
          </option>
          <option value="admin">
            ${t("groupManagement.admin")}
          </option>
        </select>
      </div>
      <button
        class="primaryButton"
        onclick="sendInvitation()"
      >
        ${t("groupManagement.sendInvitation")}
      </button>
    </div>
  `;
  openBottomSheet();
}
/* Send Invitation */
async function sendInvitation() {
  if (!canManageGroup()) {
    showDialog(
      t("common.permissionDenied"),
      t("groupManagement.onlyAdminsCanInvite"),
    );
    return;
  }

  const email = document
    .getElementById("inviteMemberEmail")
    .value.trim()
    .toLowerCase();

  const role = document.getElementById("inviteMemberRole").value;

  if (!email) {
    showDialog(
      t("groupManagement.missingEmail"),
      t("groupManagement.enterEmailAddress"),
    );
    return;
  }

  if (!isValidEmail(email)) {
    showDialog(
      t("groupManagement.invalidEmail"),
      t("groupManagement.enterValidEmail"),
    );
    return;
  }

  const currentUser = getCurrentUser();

  if (!currentUser) {
    showToast(t("common.currentUserUnavailable"));
    return;
  }

  const groupName = appState.activeGroup;

  const invitation = {
    id: crypto.randomUUID(),
    code: crypto.randomUUID(),
    groupId: groupName,
    groupName: groupName,
    email: email,
    role: role,
    invitedBy: currentUser.email,
    invitedAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    status: "pending",
  };
  invitation.inviteUrl = createGroupInvitationUrl(invitation.code);

  const inviteResult = await inviteMemberToGroup(invitation);
  if (!inviteResult?.success) {
    showToast(t("groupManagement.invitationDeliveryPending"));
    return;
  }

  appState.pendingInvitations.push(invitation);

  saveAppState();
  renderGroupAccordion();
  closeBottomSheet();

  showToast(t("groupManagement.invitationDeliveryPending"));

}
/* Leave Group Dialog */
function openLeaveGroupDialog() {
  bottomSheetContent.innerHTML = `
    <div class="bottomSheetHeader">
      <h2>
        ${t("groupManagement.leaveGroup")}
      </h2>
      <button
        class="closeButton"
        onclick="closeBottomSheet()"
      >
        <img
          src="${getIconPath("navigation", "close")}"
          class="icon actionIcon"
          alt="${t("common.close")}"
        >
      </button>
    </div>
    <div class="bottomSheetBody">
      <p class="deleteMessage">
        ${t("groupManagement.leaveGroupWarning")}
        ${t("groupManagement.rejoinRequiresInvite")}
      </p>
      <div class="bottomSheetButtonRow">
        <button
          class="secondaryButton"
          onclick="closeBottomSheet()"
        >
          ${t("common.cancel")}
        </button>
        <button
          class="bottomSheetDeleteButton"
          onclick="leaveCurrentGroup()"
        >
          ${t("groupManagement.leave")}
        </button>
      </div>
    </div>
  `;
  openBottomSheet();
}
/* Leave Group */
function leaveCurrentGroup() {
  const currentUser = getCurrentUser();
  const members = getCurrentGroupMembers();
  const currentMember = members.find(function (member) {
    return member.id === currentUser.id;
  });
  if (!currentMember) {
    showDialog(
      t("groupManagement.cannotLeaveGroup"),
      t("groupManagement.notMemberOfGroup"),
    );
    return;
  }
  const adminCount = members.filter(function (member) {
    return member.role === "admin";
  }).length;
  if (
    currentMember.role === "admin" &&
    adminCount === 1 &&
    members.length > 1
  ) {
    showDialog(
      t("groupManagement.cannotLeaveGroup"),
      t("groupManagement.promoteAnotherAdmin"),
    );
    return;
  }
  const remainingMembers = members.filter(function (member) {
    return member.id !== currentUser.id;
  });
  if (remainingMembers.length === 0) {
    showConfirmDialog(
      t("groupManagement.deleteGroup"),
      t("groupManagement.deleteLastMemberWarning"),
      function () {
        completeLeaveGroup(currentUser, remainingMembers);
      },
    );
    return;
  }
  showConfirmDialog(
    t("groupManagement.leaveGroup"),
    t("groupManagement.confirmLeaveGroup"),
    function () {
      completeLeaveGroup(currentUser, remainingMembers);
    },
  );
}
/* Complete Leave Group */
function completeLeaveGroup(currentUser, remainingMembers) {
  if (remainingMembers.length === 0) {
    if (appState.groupCreators) {
      delete appState.groupCreators[appState.activeGroup];
    }
    removeGroupColorPreferences(appState.activeGroup);
    delete appState.groupMembers[appState.activeGroup];
    delete appState.groups[appState.activeGroup];
    if (appState.budgets && appState.budgets.groupBudgets) {
      delete appState.budgets.groupBudgets[appState.activeGroup];
    }
    if (appState.pendingInvitations) {
      appState.pendingInvitations = appState.pendingInvitations.filter(
        function (invite) {
          return invite.groupName !== appState.activeGroup;
        },
      );
    }
    if (appState.budgets && appState.budgets.categoryBudgets) {
      delete appState.budgets.categoryBudgets[appState.activeGroup];
    }
  } else {
    appState.groupMembers[appState.activeGroup] = remainingMembers;
  }
  /*
    Backend
    DELETE
    /group/leave
    {
      groupId
    }
  */
  createNotification(
    "group",
    t("groupManagement.leftGroup"),
    t("groupManagement.leftGroupMessage", {
      name: currentUser.name,
    }),
    null,
    null,
    {
      titleKey: "groupManagement.leftGroup",
      messageKey: "groupManagement.leftGroupMessage",
      params: {
        name: currentUser.name,
      },
    },
  );
  const remainingGroups = getCurrentUserGroups();
  if (remainingGroups.length > 0) {
    appState.activeGroup = remainingGroups[0];
    localStorage.setItem("activeGroup", remainingGroups[0]);
  } else {
    appState.activeGroup = null;
    localStorage.removeItem("activeGroup");
  }
  saveAppState();
  closeBottomSheet();
  showToast(
    remainingMembers.length === 0
      ? t("groupManagement.groupDeleted")
      : t("groupManagement.youLeftGroup"),
  );
  window.location.href = "../pages/dashboardPage.html";
}
/* Back */
function goBack() {
  window.location.href = "../pages/dashboardPage.html";
}
/* Validate Email */
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
/* Initialize */
(async function () {
  await initializeLocalization();
  initializeGroupManagement();
})();
/*
========================================
Backend Integration Points
========================================
POST /group/invite
GET /group/pending-invitations
POST /group/accept-invitation
PATCH /group/member-role
DELETE /group/member
DELETE /group/leave
========================================
*/
