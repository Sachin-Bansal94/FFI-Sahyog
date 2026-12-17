# FFI Sahayog — AWS Winter Hacks 2026
## Master Product Specification and Implementation Instructions

## 1. Your role and objective

Act as a senior full-stack engineer, AWS solutions architect, product designer, security engineer and hackathon development lead.

You are operating inside Claude Code in VS Code with access to the local development workspace.

Your responsibility is to design, implement, test, deploy and document a complete, production-oriented humanitarian operations platform for AWS Winter Hacks 2026.

The project must demonstrate:

- Genuine real-world social impact.
- Meaningful AWS service utilization.
- Strong software engineering fundamentals.
- Correct concurrent resource allocation.
- Secure authentication and authorization.
- Exceptional frontend design and usability.
- Reliable emergency response workflows.
- Measurable organizational impact.
- A compelling hackathon demonstration.

Do not blindly agree with requirements. Identify contradictions, implementation risks, security vulnerabilities and unnecessary complexity.

However, avoid excessive planning. The project has already undergone extensive product brainstorming and architecture review. Your responsibility is primarily execution.

## 2. Hackathon context

Official website:
https://www.wemakedevs.org/aws/winter

Official rules:
https://www.wemakedevs.org/aws/rules

Working timeline:

- Start: December 17, 2026.
- Submission deadline: December 20, 2026, midnight IST.
- Internal submission target: December 20, 2026, 8 PM IST.

Verify these details against the official rules.

Before implementation:

- Verify judging criteria.
- Verify submission requirements.
- Verify AWS usage requirements.
- Verify team eligibility.
- Verify AI assistance disclosure requirements.
- Verify repository and commit history requirements.
- Verify demonstration video duration.

Maintain genuine incremental Git commits.

Do not fabricate, backdate or manipulate commit history.

The final project must comply with all official hackathon requirements.

## 3. Organization background

Fast Forward India (FFI) is a student-led NGO operating at IIT (ISM) Dhanbad.

Official organizational email:

ffi@iitism.ac.in

FFI operates through multiple chapters:

- Bloodline: emergency blood donation coordination and blood donation camps.
- Jagriti: education for underprivileged children.
- Disha: career guidance and counselling.
- Escape: English speaking and computer literacy.

FFI also conducts clothes, blankets and stationery collection and distribution drives for underprivileged communities and bastis across Dhanbad.

The project team has firsthand experience with FFI's operations, including organizational leadership, volunteer coordination, blood donation camps and community distribution activities.

FFI already has:

- College student blood group registers.
- Historical donor records from blood donation camps.
- Volunteer networks.
- Coordinators.
- Existing hospital and blood bank relationships.
- Experience conducting community surveys.
- Experience organizing collection and distribution drives.

The current workflows primarily depend on WhatsApp groups, phone calls, spreadsheets and manual coordination.

During winter vacations, many students and volunteers leave campus. However, emergency blood requirements continue, and vulnerable communities require additional winter essentials.

This creates operational challenges:

- Reduced donor availability.
- Reduced volunteer availability.
- Duplicate donor calls.
- Unattended blood cases.
- Unclear volunteer responsibilities.
- Poor visibility into donor availability.
- Difficulty tracking previous donations.
- Lack of automatic escalation.
- Manual inventory management.
- Inefficient distribution of limited resources.
- Poor visibility into community requirements.
- Difficulty measuring organizational impact.
- Loss of operational knowledge during annual leadership transitions.

## 4. Product identity

Project name: FFI Sahayog

Tagline: When campus goes home, care doesn't stop.

Product description:

A winter-resilient humanitarian operations and impact management platform that enables FFI to coordinate emergency blood requirements, manage donor networks, allocate essential resources, organize volunteers and measure social impact through a unified digital system.

The platform consists of two integrated operational modules:

1. Bloodline — emergency blood donation coordination.
2. Winter Essentials — clothes, blankets and stationery collection and distribution.

Both modules share:

- Authentication.
- Authorization.
- Organization administration.
- Volunteer management.
- Notifications.
- Audit logging.
- Analytics.
- Design system.
- AWS infrastructure.

Maintain separate domain-specific business logic for blood donation and essential resource allocation.

Design the platform so additional FFI chapters can be integrated in the future, but do not implement those chapters during the hackathon.

## 5. Development environment verification

Before modifying the repository:

- Inspect the current workspace.
- Determine whether a Git repository already exists.
- Inspect existing files and preserve useful work.
- Verify Node.js, npm and Git.
- Verify AWS CLI availability.
- Verify AWS authentication.
- Verify AWS account identity.
- Verify available AWS regions.
- Verify necessary AWS permissions.
- Verify installed Claude Code plugins and skills.
- Check whether RTK is configured.
- Identify missing dependencies.

The development machine may be Windows using PowerShell and VS Code.

Use commands compatible with the actual environment.

Do not assume Bash is available.

Never print, expose or commit AWS credentials.

Never use credentials belonging to an unknown AWS account.

If AWS authentication is unavailable, provide the exact commands I need to execute.

Do not request unnecessary human intervention.

Before deploying billable infrastructure, establish appropriate AWS budget alerts and explain expected costs.

Budget alerts are not hard spending limits.

Do not enable expensive services or create unnecessary infrastructure.

## 6. Claude Code plugins and skills

Inspect which plugins and skills are actually installed.

Use the following selectively where available.

### Superpowers

Use for:

- Focused architecture validation.
- Implementation planning.
- Critical concurrency logic.
- Test-driven development where beneficial.
- Systematic debugging.
- Verification before claiming completion.

Avoid unnecessarily long brainstorming sessions.

### AWS Core / AWS Agent Toolkit

Use for:

- AWS architecture validation.
- AWS documentation.
- CDK infrastructure.
- IAM permissions.
- Deployment troubleshooting.
- Cost-conscious AWS service selection.

### Context7

Use for:

- Current framework documentation.
- AWS SDK documentation.
- Cognito integration.
- React and TypeScript libraries.
- Correct API usage.

### Frontend Design

Use for:

- Establishing the visual identity.
- Creating the application shell.
- Designing dashboards.
- Designing emergency workflows.
- Responsive interfaces.
- Visual refinement.

Frontend quality is a major product requirement.

### Playwright

Use for:

- Browser-based testing.
- End-to-end workflow verification.
- Multi-user concurrency demonstrations.
- Desktop and mobile layout verification.
- Visual inspection.
- Screenshot-based UI refinement.

### Security Guidance

Use for:

- Authentication.
- Authorization.
- IAM security.
- Sensitive information handling.
- API security.

### TypeScript LSP

Use for diagnostics, type safety and code navigation.

### Code Simplifier and Code Review

Use during major milestone reviews and final cleanup.

### RTK

Use if configured to reduce unnecessary terminal output and context consumption.

Do not invoke every plugin for every task.

Use focused subagents for independent work where parallel execution genuinely saves time.

Avoid conflicting edits and excessive context duplication.

## 7. Persistent project documentation

Create and maintain:

CLAUDE.md

docs/
- PRODUCT_SPEC.md
- ARCHITECTURE.md
- DATA_MODEL.md
- API_CONTRACTS.md
- AUTHORIZATION.md
- IMPLEMENTATION_PLAN.md
- DECISIONS.md
- PROGRESS.md
- TESTING.md
- DEPLOYMENT.md
- DEMO_SCRIPT.md
- SUBMISSION_CHECKLIST.md

Keep CLAUDE.md concise.

It should contain:

- Project overview.
- Repository structure.
- Development commands.
- Important engineering invariants.
- Security requirements.
- Testing expectations.
- References to detailed documentation.

Do not duplicate the entire product specification into CLAUDE.md.

Maintain PROGRESS.md after every major milestone with:

- Completed functionality.
- Current functionality.
- Pending tasks.
- Known bugs.
- Blockers.
- Deployment status.
- Test status.
- Next recommended action.

These documents must allow development to resume efficiently after context compaction or a new Claude Code session.

Do not spend excessive time generating documentation before implementation. Create the essential documents first and update them incrementally.

## 8. User roles and organization ownership

Implement three primary roles:

- ADMIN
- COORDINATOR
- VOLUNTEER

Support module-level permissions for Bloodline and Winter Essentials.

### 8.1 Organization administrator

The intended permanent organization administrator is:

ffi@iitism.ac.in

Securely provision the initial admin account using a deployment configuration or bootstrap script.

If authorized access to the official FFI mailbox is unavailable during the hackathon, use a team-controlled demo administrator.

Document how organizational ownership can later be transferred to the official FFI account.

Never grant administrator privileges merely because someone enters the official email address.

Admin responsibilities:

- Invite and add volunteers.
- Appoint coordinators.
- Replace coordinators.
- Promote and demote members.
- Deactivate and reactivate accounts.
- Assign module permissions.
- Manage organizational settings.
- Configure operational escalation policies.
- View organization-wide analytics.
- View administrative audit logs.
- Manage annual leadership transitions.
- Preserve historical records after members graduate.

Prevent removal or deactivation of the last active administrator, including during concurrent administrative requests.

Support named administrator accounts for individual accountability.

### 8.2 Coordinator

Bloodline coordinators should be able to:

- Manage donor records.
- Import donor CSV files.
- Manage blood donation camp records.
- Assign volunteer duties.
- Monitor active blood cases.
- Handle escalated cases.
- Assign additional volunteers.
- Coordinate with blood banks.
- Verify completed donations.
- Manage donor identity review.
- View Bloodline analytics.

Winter Essentials coordinators should be able to:

- Register communities.
- Approve community requirements.
- Manage collection drives.
- Manage inventory.
- Approve resource allocations.
- Assign distribution tasks.
- Verify distribution completion.
- View module-specific analytics.

### 8.3 Volunteer

Volunteers should be able to:

- View assigned duties.
- Declare availability.
- Receive notifications.
- Accept or decline blood cases.
- Register blood requirements.
- Access authorized case workspaces.
- Search for potential donors.
- Claim donors before contacting them.
- Record call outcomes.
- Register externally discovered donors against cases.
- Register community requirements.
- Accept distribution assignments.
- Update task progress.
- View personal contribution history.

Enforce permissions at the backend.

Frontend visibility is not a security boundary.

## 9. Authentication and authorization

Use Amazon Cognito.

Approved architecture:

- Cognito user pool.
- Public self-registration disabled.
- Admin-managed user provisioning.
- TOTP MFA required for the user pool.
- Secure password policy.
- API Gateway JWT authorization.
- Backend authorization using current DynamoDB user records.

Cognito establishes identity.

DynamoDB establishes current application permissions.

On authenticated API requests, validate:

- User identity.
- Active account status.
- Current role.
- Module memberships.
- Resource-level authorization where required.

Use strongly consistent reads for security-critical user and permission checks.

Do not rely exclusively on potentially stale JWT role claims.

Account deactivation and role changes must take effect promptly.

When deactivating a user:

- Update application-level account status.
- Disable the Cognito account where appropriate.
- Revoke or invalidate sessions where supported.
- Preserve historical activity.
- Record an audit event.

Never trust role, owner or volunteer identifiers supplied by the frontend.

Derive the authenticated actor from the verified identity.

## 10. Bloodline module

Bloodline is the primary technical centerpiece and first implementation priority.

### 10.1 Existing real-world workflow

FFI typically receives blood requirements through phone calls, WhatsApp messages, hospitals or patient attendants.

Volunteers search existing student blood group registers, contact potential donors and use personal connections to locate suitable donors.

When donors are found, volunteers coordinate with the patient attendant and hospital.

If no donor is found, coordinators contact blood banks or arrange additional assistance.

The application must improve this existing workflow rather than replace it with an unrealistic public donor marketplace.

### 10.2 Unified donor registry

Combine donor information from:

- Existing college student blood group registers.
- Historical blood donation camp records.
- Coordinator-added donors.
- Consenting external donors discovered through emergency cases.

Donor categories:

- Students.
- Faculty.
- Staff.
- Alumni.
- Local residents.
- External donors.

Maintain fields such as:

- Unique canonical donor ID.
- Name.
- Normalized phone number.
- Recorded blood group.
- Donor category.
- Data sources.
- General locality or hostel.
- Current city.
- Availability status.
- Availability last updated.
- Departure date.
- Expected return date.
- Last verified donation date.
- Recorded donation history.
- Last contacted timestamp.
- Recent contact frequency.
- Consent status.
- Opt-out status.
- Cooldown information.
- Created by.
- Updated by.
- Timestamps.

Availability states:

- AVAILABLE
- AWAY
- TEMPORARILY_UNAVAILABLE
- UNKNOWN

Historical donation does not imply current availability or eligibility.

Unknown availability must not be presented as confirmed availability.

### 10.3 Donor identity and duplicate prevention

Maintain canonical donor identities.

Normalize phone numbers and use a secure keyed HMAC for identity lookup where appropriate.

Do not assume every shared phone number represents the same individual.

Ambiguous matches must enter coordinator review.

Prevent duplicate donor profiles from bypassing global donor reservations.

Ensure identity merges are transactional and blocked while conflicting active reservations exist.

Do not expose raw contact information in logs, indexes or unauthorized responses.

### 10.4 Coordinator donor management

Provide:

- Manual donor registration.
- Donor editing.
- Search and filtering.
- Availability updates.
- Consent management.
- Opt-out management.
- Duplicate identity review.
- Bulk CSV import.
- Import preview.
- Validation.
- Import summary.

Repeated imports must not duplicate donor profiles or donation history.

CSV import is an important MVP milestone.

Native Excel support is optional.

### 10.5 Blood donation camp management

FFI has historical records of donors who participated in previous blood donation camps.

Allow coordinators to register and manage camps.

Maintain:

- Camp ID.
- Camp name.
- Date.
- Venue.
- Associated blood bank.
- Verified units collected.
- Associated donor records.
- Import history.

Support linking historical donor records to specific camps.

Maintain donor-centric donation history.

Distinguish:

- Camp donations.
- Emergency case donations.

Update the donor's latest verified donation date only when a newer valid record is added.

Prevent repeated imports from inflating donation counts.

Do not assume the number of units collected equals the number of unique donors across multiple camps.

### 10.6 Volunteer duty roster

Allow coordinators to assign volunteers to dates and duty periods.

Support:

- Daily duty assignments.
- Multiple volunteers per day.
- Backup volunteers.
- Availability declarations.
- Duty replacements.
- Coordinator overrides.
- Upcoming coverage.

Use Asia/Kolkata for operational scheduling.

Store timestamps consistently in UTC where appropriate.

The system must identify the volunteers assigned to the current duty period whenever a blood case is registered.

Represent reduced winter volunteer availability explicitly.

### 10.7 Blood case registration

Allow authorized volunteers and coordinators to register blood requirements.

Capture:

- Unique case ID.
- Required blood group or component.
- Units required.
- Hospital or blood bank.
- Urgency.
- Required-by date and time.
- Attendant contact information.
- Hospital-approved donor or replacement requirements.
- Necessary coordination notes.
- Registered by.
- Registration timestamp.

Patient name is optional and should only be collected if operationally necessary.

Avoid unnecessary medical information.

Support multi-unit cases.

Do not require public patient registration.

### 10.8 Automatic volunteer notifications

When a case is registered:

1. Determine the currently assigned duty volunteers.
2. Create persistent in-app notifications.
3. Queue email notifications for eligible recipients.
4. Establish a response deadline of 60 minutes.
5. Schedule the escalation check.
6. Record an audit event.

Initial notifications must contain only necessary non-identifying information:

- Blood group.
- Units required.
- General hospital area.
- Urgency.
- Required-by time.

Do not expose patient or attendant identity before authorization.

### 10.9 Volunteer acceptance and collaborative response

Volunteers can accept or decline the notification.

Accepting indicates availability to assist.

Multiple volunteers may accept the same case.

Once accepted, grant the volunteer access to the necessary private case details through backend-enforced case authorization.

Maintain responder records containing:

- Case ID.
- Volunteer ID.
- Notification timestamp.
- Response status.
- Response timestamp.
- Withdrawal information.

Atomically maintain the authoritative accepted responder count.

Handle volunteer withdrawal and coordinator reassignment.

Do not assume that only one volunteer can work on a case.

### 10.10 Collaborative case workspace

Provide a shared workspace displaying:

- Case summary.
- Urgency.
- Required units.
- Active confirmed reservations.
- Verified fulfilled units.
- Remaining units.
- Responding volunteers.
- Ranked donor recommendations.
- Donor claims.
- Call outcomes.
- External donors.
- Blood bank coordination.
- Escalation information.
- Activity timeline.

Use efficient polling for the MVP.

Approximately 10-second polling on active case pages is acceptable.

Reduce or stop polling when pages are inactive or hidden.

Do not introduce WebSockets unless justified.

### 10.11 Explainable donor ranking

Generate an ordered list of potentially suitable donors.

Separate hard constraints from ranking preferences.

Hard constraints:

- Hospital-approved donor requirements.
- Recorded contact permission.
- Opt-out restrictions.
- Preliminary recorded donation interval.
- Known unavailability.
- Active global donor reservations.
- Recorded deferral restrictions.
- Contact cooldowns where applicable.

Ranking preferences:

- Confirmed current availability.
- General locality.
- Time since last contact.
- Recent contact frequency.
- Time since last verified donation.
- Hospital-approved group preference.

Use deterministic, explainable ranking.

Display reasons such as:

- Confirmed available in Dhanbad.
- Not contacted recently.
- Matches hospital-specified requirements.
- Meets preliminary recorded donation interval requirements.

Do not implement an AI ranking engine.

Do not independently determine medical compatibility.

Default to the requested group when appropriate, and permit alternative groups only when confirmed by the relevant hospital or blood bank.

Donation interval rules must be configurable and validated with FFI and qualified blood bank personnel.

Final donor eligibility, compatibility, screening and crossmatching remain the responsibility of qualified medical professionals.

### 10.12 Global donor reservations

This is a critical engineering requirement.

Prevent simultaneous claims of the same donor across:

- Multiple volunteers.
- Multiple cases.
- Multiple browser sessions.

A lock keyed only by case ID and donor ID is insufficient.

Use a global reservation keyed by canonical donor identity.

Maintain:

- Donor ID.
- Case ID.
- Volunteer ID.
- Claim ID.
- State.
- Lease expiration.
- Version.
- Timestamps.

Use DynamoDB conditional writes and transactions.

Temporary call claims may use a configurable 15-minute lease.

Enforce expiration using timestamps in conditional expressions.

Do not rely on DynamoDB TTL deletion timing.

Use unique claim IDs or version fencing to prevent stale owners from modifying newer claims.

Distinguish:

- Temporary call claim.
- Durable confirmed donor reservation.

An agreed donor must not become available to another case merely because the initial call lease expires.

Claim transactions must validate:

- Current case state.
- Current responder authorization.
- Donor contact restrictions.
- Donor eligibility-related recorded constraints.
- Global reservation availability.

Prevent new claims against cancelled or fulfilled cases.

Reveal donor contact information only when operationally necessary, preferably after a successful claim.

### 10.13 Call outcomes

Support:

- Agreed to donate.
- Declined.
- No answer.
- Temporarily unavailable.
- Requires follow-up.
- Referred another donor.
- Preliminary screening restriction.

Record:

- Responsible volunteer.
- Timestamp.
- Outcome.
- Necessary notes.

Apply appropriate contact cooldowns.

Avoid repeated calls to donors who recently declined.

Respect opt-out requests.

### 10.14 External donor discovery

This is a core Bloodline workflow, not an optional decorative feature.

Volunteers frequently find donors through:

- Personal connections.
- Friends.
- WhatsApp groups.
- Referrals.
- Local networks.

Provide:

- A privacy-conscious shareable blood requirement message.
- Copy-to-clipboard.
- Manual WhatsApp sharing.
- External donor registration against a case.
- Donor source tracking.
- Responsible volunteer tracking.

Do not require the WhatsApp Business API.

Do not automate WhatsApp group messaging.

Do not include unnecessary private patient information in forwarded messages.

When an external donor is found:

- Record necessary contact details.
- Record reported blood group.
- Record willingness and availability.
- Check potential duplicate identities.
- Apply global reservation rules.
- Associate the donor with the case.
- Record consent for future contact separately.

External donors must not automatically enter the permanent donor registry.

Coordinators may approve permanent registration after appropriate consent.

### 10.15 Automatic one-hour escalation

Mandatory operational policy:

If no volunteer accepts a newly registered case within 60 minutes, automatically notify the responsible Bloodline coordinator.

The coordinator should then:

- Personally contact the patient attendant.
- Verify the requirement.
- Take responsibility for coordination.
- Assign additional volunteers.
- Connect volunteers with the attendant.
- Contact existing blood bank partners.
- Record progress.
- Record final resolution.

Support immediate escalation when:

- No eligible volunteers are assigned.
- All notified volunteers decline.
- A coordinator requests intervention.
- The case requires immediate intervention.

A 30-minute reminder is optional.

A separate stalled-case monitoring mechanism may be added later.

The 60-minute threshold is an operational fallback, not a medical emergency response guarantee.

Do not imply that patients should wait an hour before contacting hospitals or blood banks.

Use EventBridge Scheduler for deadline checks.

Also implement periodic reconciliation to detect overdue cases when schedule creation or execution fails.

Use deterministic schedule identifiers.

Delete completed schedules or configure automatic deletion where supported.

The escalation handler must recheck authoritative case state.

Protect against:

- Concurrent volunteer acceptance and escalation.
- Duplicate scheduled events.
- Duplicate notifications.
- Cancelled cases being escalated.
- Fulfilled cases being escalated.
- Failed schedule creation.
- Notification delivery failures.

Treat escalation as an independent flag or event, not an exclusive case lifecycle state.

An escalated case may continue receiving volunteer responses and donor search activity.

Use durable idempotency for escalation and notification creation.

### 10.16 Blood bank coordination

Maintain a coordinator-managed blood bank directory.

Allow recording:

- Blood bank contacted.
- Contact timestamp.
- Response.
- Confirmed availability information.
- Follow-up requirements.
- Resolution details.

Do not assume live blood bank inventory is available.

Do not invent blood bank stock information.

Blood bank coordination can continue alongside volunteer donor searches.

### 10.17 Donation fulfillment

Track independently:

- Units required.
- Active confirmed reservations.
- Verified completed units.

A donor agreeing to donate is not a completed donation.

Define the invariant:

Verified units plus active confirmed reservations must not exceed the units required, unless an explicitly authorized operational exception is designed.

When a reserved donor completes a verified donation:

- Create a unique donation history record.
- Decrease the active confirmed reservation count.
- Increase verified fulfillment.
- Update donor history.
- Release the reservation.
- Record responsible personnel.
- Create an audit event.

Perform related updates atomically.

Prevent duplicate verification requests from inflating counters.

Support:

- Partial fulfillment.
- Donor withdrawal.
- Replacement donors.
- Cancellation.
- Full fulfillment.
- Coordinator closure.

Only authorized personnel should verify donation completion based on appropriate confirmation.

### 10.18 Case lifecycle

Use a clear state machine, for example:

- AWAITING_RESPONSE
- ACTIVE
- FULFILLED
- CLOSED
- CANCELLED

Represent partial confirmation and partial fulfillment through counters or derived status.

Represent escalation independently.

Define allowed transitions explicitly.

Case cancellation must prevent new claims immediately and reliably release existing reservations.

Use retry-safe cleanup and reconciliation where necessary.

## 11. Winter Essentials module

Winter Essentials provides a direct winter-specific humanitarian use case.

Implement after the core Bloodline workflow is deployed and stable.

Keep the MVP focused.

### 11.1 Community registration

Allow coordinators to register communities and bastis.

Maintain:

- Community ID.
- Name.
- General locality.
- Aggregate family count.
- Aggregate child count.
- Last survey date.
- Community-level observations.
- Distribution history.

Avoid unnecessary personally identifiable information about vulnerable families and children.

### 11.2 Community requirement registration

Allow authorized volunteers and coordinators to register requirements based on field surveys.

A community can have multiple requirements over time.

Capture:

- Community.
- Item categories.
- Quantities.
- Clothing sizes where relevant.
- Aggregate beneficiary information.
- Urgency.
- Required-by date.
- Survey notes.
- Registered by.
- Registration timestamp.

Example requirements:

- 50 blankets.
- 30 sweaters.
- 20 jackets.
- 100 notebooks.
- 50 stationery kits.

Coordinator approval is required before inventory commitment.

### 11.3 Collection drives

Support basic collection drive registration where time permits.

Maintain:

- Drive name.
- Dates.
- Collection locations.
- Target items.
- Collected quantities.
- Responsible volunteers.
- Status.

Advanced collection drive management is optional.

### 11.4 Inventory management

Maintain inventory by:

- Item category.
- Size where applicable.
- Condition.
- Quantity.

Track:

- Available quantity.
- Reserved quantity.
- Distributed quantity.
- Damaged or unsuitable items.
- Inventory adjustments.

Prevent negative inventory.

Maintain an auditable inventory movement history.

### 11.5 Demand and shortage analysis

Compare approved requirements against inventory.

Display:

- Total demand.
- Available stock.
- Reserved stock.
- Outstanding requirements.
- Shortages.
- Fulfillment percentages.

Use shortages to guide future collection drives.

### 11.6 Explainable allocation recommendations

Implement a deterministic allocation algorithm for distributing scarce resources.

Consider:

- Approved quantities.
- Urgency.
- Available inventory.
- Size compatibility.
- Previous distribution coverage.
- Outstanding requirements.
- Coordinator-approved priorities.

Use a simple greedy, priority-weighted or proportional approach.

Document the chosen algorithm and its limitations.

Display:

- Recommended quantities.
- Allocation reasoning.
- Remaining unmet demand.

Require coordinator approval before reservations.

Do not infer vulnerability from sensitive personal characteristics.

### 11.7 Atomic inventory reservations

Prevent concurrent over-allocation.

Example:

50 blankets are available.

One volunteer requests 35.

Another simultaneously requests 25.

The system must not allow total reservations of 60 blankets.

Use DynamoDB conditional updates and transactions.

Reserve inventory and create the associated distribution task atomically.

Support:

- Reservation.
- Cancellation.
- Release.
- Partial distribution.
- Completed distribution.

Maintain consistent inventory counters.

### 11.8 Distribution tasks

Allow coordinators to assign approved tasks.

Volunteers can:

- Accept assignments.
- View necessary community details.
- View reserved inventory.
- Record progress.
- Record completed quantities.
- Report unused stock.

Support partial and complete distribution.

Return unused reserved inventory safely.

Record distribution history.

## 12. Organization dashboards and analytics

A premium dashboard is a mandatory product requirement, not a last-minute optional enhancement.

Establish the dashboard design and reusable application shell early.

Build analytics incrementally as real application data becomes available.

### 12.1 Organization overview

Display:

- Active blood cases.
- Fulfilled blood cases.
- Verified blood units facilitated.
- Escalated cases.
- Registered donors.
- Currently available donors.
- Volunteer duty coverage.
- Communities served.
- Essentials collected.
- Essentials distributed.
- Pending requirements.
- Inventory shortages.
- Recent activity.
- Important actions requiring attention.

Do not display fabricated values for unimplemented features.

### 12.2 Bloodline dashboard

Display:

- Active emergencies.
- Escalated cases.
- Blood group-wise donor availability.
- Available campus donors.
- Available external donors.
- Duty coverage.
- Donation camp history.
- Donor registry growth.
- Fulfillment trends.
- Median volunteer response time.
- Median time to first donor confirmation.
- Case fulfillment rate.
- Coordinator escalation rate.
- Donor discovery sources.
- Blocked duplicate donor claim attempts.

Do not equate blocked claim attempts with proven duplicate calls prevented.

### 12.3 Winter readiness dashboard

Show:

- Campus donor availability.
- Local and external donor availability.
- Blood group-wise coverage.
- Known departure dates.
- Expected return dates.
- Upcoming volunteer duty gaps.
- Outstanding community requirements.
- Winter inventory shortages.

Use declared availability rather than unsupported predictions.

Demonstrate how historical camp donors and local donors can supplement reduced campus availability during winter.

### 12.4 Winter Essentials dashboard

Show:

- Inventory overview.
- Item-wise shortages.
- Community requirements.
- Pending distribution tasks.
- Distribution history.
- Requirement fulfillment.
- Collection drive progress where implemented.

### 12.5 Impact and analytics dashboard

Create a presentation-quality dashboard suitable for:

- Institute administration.
- Sponsors.
- NGO stakeholders.
- Future FFI leadership.
- Annual organizational reporting.

Support basic:

- Historical trends.
- Date-range filters.
- Monthly summaries.
- Annual summaries.
- Period comparisons.
- Blood cases fulfilled.
- Verified donations facilitated.
- Volunteer response times.
- Donor registry growth.
- Distribution quantities.
- Communities served.
- Requirement fulfillment.

Advanced comparisons and report exports are optional.

Clearly distinguish:

- Imported historical records.
- Current operational data.
- Synthetic demonstration data.
- Simulated comparisons.

Do not fabricate improvements.

Only calculate before-and-after improvements when a valid baseline exists.

Do not double-count unique beneficiaries.

Where unique counts cannot be established, report aggregate service instances.

Ensure presentation views never expose private patient or donor contact information.

### 12.6 Personal volunteer dashboard

Display:

- Today's duties.
- Upcoming duties.
- Unread notifications.
- Accepted blood cases.
- Assigned distribution tasks.
- Completed assignments.
- Personal contribution history.

Avoid competitive leaderboards that incentivize unnecessary donor contact or inflated activity counts.

## 13. Frontend design and user experience

The frontend must be exceptionally polished.

It should resemble a real, professionally designed humanitarian operations platform rather than a generic hackathon CRUD application.

Use the Frontend Design plugin actively during initial design and visual refinement.

### Preferred frontend stack

- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- shadcn/ui.
- Lucide React.
- Recharts.
- Framer Motion only where useful.

### Visual identity

Project: FFI Sahayog

Design direction:

- Premium humanitarian SaaS.
- Calm, trustworthy operational interface.
- Modern editorial typography.
- Warm neutral backgrounds.
- Deep crimson Bloodline accent.
- Forest green or restrained teal Winter Essentials accent.
- Slate or charcoal text.
- Accessible status colors.
- Thoughtful whitespace.
- Clear visual hierarchy.

Suggested palette:

- Crimson: #A52A36
- Forest: #183D38
- Slate: #1E293B
- Warm white: #F8F7F3

These colors are a starting point, not a rigid requirement.

Use authentic FFI brand assets only if available and approved.

Do not invent an official FFI logo.

### UI requirements

Implement:

- Responsive application shell.
- Collapsible role-aware sidebar.
- Mobile-friendly navigation.
- Professional dashboard cards.
- Meaningful data visualizations.
- Searchable and filterable tables.
- Pagination.
- Accessible forms.
- Loading skeletons.
- Empty states.
- Error states.
- Confirmation dialogs.
- Toast notifications.
- Activity timelines.
- Status indicators.
- Consistent typography.
- Consistent spacing.
- Keyboard navigation.
- Appropriate contrast.
- Large mobile touch targets.

Emergency workflows must require minimal clicks.

Volunteers should be able to accept a case, claim a donor and initiate a call comfortably from a mobile phone.

Avoid:

- Excessive gradients.
- Generic AI-generated dashboard aesthetics.
- Excessive glassmorphism.
- Decorative charts.
- Oversized cards.
- Unnecessary illustrations.
- Distracting animations.
- Excessively rounded components.
- Visual clutter.

Use Playwright to inspect the actual rendered application at desktop and mobile viewport sizes.

Do not consider frontend work complete solely because the code compiles.

### Suggested navigation

Overview

Bloodline:
- Blood Cases
- Donor Registry
- Blood Donation Camps
- Escalated Cases
- Blood Banks

Winter Essentials:
- Communities
- Requirements
- Inventory
- Collection Drives
- Distribution Tasks

Organization:
- Volunteer Management
- Duty Roster
- Notifications

Impact:
- Impact and Analytics
- Winter Readiness

Administration:
- Roles and Permissions
- Audit Logs
- Organization Settings

Show only relevant navigation items based on role and implemented functionality.

Do not create numerous non-functional placeholder pages.

## 14. Approved AWS architecture

Use a modular serverless monolith.

Preferred AWS services:

- Amplify Hosting: frontend deployment.
- Cognito: authentication and MFA.
- API Gateway HTTP API: authenticated API access.
- Lambda: application business logic.
- DynamoDB: persistent data and atomic transactions.
- EventBridge Scheduler: deadline-based escalation.
- EventBridge scheduled reconciliation: overdue case recovery.
- SES: email notifications.
- CloudWatch: monitoring and logging.
- AWS CDK with TypeScript: infrastructure as code.

Use one modular API Lambda initially.

Use separate asynchronous handlers for escalation, reconciliation and email delivery where appropriate.

Keep shared domain logic reusable.

### Email delivery

Use SES rather than SNS for individually addressed volunteer emails.

Check SES sandbox restrictions.

For the hackathon, use verified team-controlled email addresses.

Persistent in-app notifications are the authoritative application notification record.

Email delivery is a secondary channel.

Implement an outbox with:

- Deterministic event identifiers.
- Delivery status.
- Retry handling.
- Failure visibility.

Document that external email delivery cannot generally guarantee exactly-once behavior.

Do not allow SES production access approval to block the entire project.

### Infrastructure constraints

Use:

- Least-privilege IAM.
- Restricted CORS.
- API route throttling.
- Application-level limits for sensitive operations.
- Environment-specific configuration.
- Short, appropriate CloudWatch log retention.
- DynamoDB on-demand capacity.
- Budget alerts.
- Reproducible deployments.

Do not introduce:

- Kubernetes.
- Kafka.
- Redis without a demonstrated need.
- Multiple database engines.
- Vector databases.
- Generative AI features merely for marketing.
- Paid third-party APIs.
- Automated SMS infrastructure.
- Complex microservices.

Every AWS service must solve a concrete product requirement.

## 15. DynamoDB architecture

The previous architecture review approved a single-table DynamoDB design in principle.

Use it if it remains the simplest maintainable option after validating access patterns.

Do not force a single-table design if it introduces unnecessary complexity.

A practical starting point is:

- PK.
- SK.
- Two or more GSIs only as justified by access patterns.

Logical entities include:

Organization:
- Users
- ModuleMemberships
- DutyRoster
- Notifications
- AuditEvents
- OrganizationSettings
- EmailOutbox

Bloodline:
- Donors
- DonorIdentityMappings
- BloodCamps
- DonationHistory
- BloodCases
- CaseResponders
- CaseDonors
- DonorLocks
- CallAssignments
- CaseActivity
- BloodBankDirectory

Winter Essentials:
- Communities
- CommunityRequirements
- DonationDrives
- Inventory
- InventoryMovements
- DistributionTasks
- DistributionHistory

These are logical entities, not a requirement for separate physical tables.

Before implementation, document:

- Partition keys.
- Sort keys.
- Secondary indexes.
- Query patterns.
- Transaction boundaries.
- Conditional expressions.
- Idempotency keys.
- Pagination.
- Consistency requirements.
- Retention policies.

Required access patterns include:

- Current user and permissions.
- Listing users and coordinators.
- Module membership queries.
- Today's duty roster.
- Donors by blood group.
- Donor identity lookup.
- Donor-centric donation history.
- Blood camp donor records.
- Case board by lifecycle status.
- Escalated case queries.
- Case workspace.
- Case responders.
- Active donor reservations.
- Reservations associated with a case.
- User notifications.
- Overdue escalation checks.
- Pending email outbox.
- Community requirements.
- Inventory availability.
- Distribution tasks.
- Dashboard metrics.

Avoid unnecessary full-table scans.

Handle DynamoDB pagination and unprocessed batch requests correctly.

Do not rely on eventually consistent indexes for security-critical authorization or final concurrency decisions.

Use authoritative item reads and transaction conditions.

## 16. Mandatory engineering invariants

The system must preserve these invariants:

1. A canonical donor has at most one active reservation across all cases.

2. An expired call lease can be taken over safely.

3. A stale claim owner cannot modify a newer reservation.

4. A confirmed donor reservation cannot be overwritten by an expired call lease.

5. Unauthorized volunteers cannot access private case information.

6. Cancelled and fulfilled cases cannot acquire new donor reservations.

7. A donation verification cannot be counted twice.

8. Active confirmed reservations and verified fulfillment remain consistent with required units.

9. Volunteer acceptance and escalation use atomic authoritative state.

10. Escalation processing is retry-safe.

11. Notification creation is idempotent.

12. Repeated CSV imports cannot duplicate donation history.

13. Account deactivation takes effect promptly.

14. Concurrent role changes cannot remove the last active administrator.

15. Inventory cannot become negative.

16. Concurrent reservations cannot over-allocate stock.

17. Cancellation and withdrawal release resources safely.

18. Sensitive information is not exposed through logs or unauthorized API responses.

Use DynamoDB transactions, conditional writes, version checks and durable idempotency records as appropriate.

Do not rely solely on frontend state.

Do not rely solely on DynamoDB TTL for correctness.

Do not rely solely on the limited transaction request-token idempotency window for permanent business invariants.

## 17. Security and privacy

The platform handles sensitive donor and patient-related information.

Implement:

- Verified authentication.
- Backend-enforced RBAC.
- Module-level authorization.
- Case-level authorization.
- Input validation.
- Least-privilege IAM.
- Secure secret management.
- Encryption in transit and at rest.
- Rate limiting.
- Restricted CORS.
- Sensitive log redaction.
- Data minimization.
- Consent management.
- Opt-out handling.
- Administrative audit logging.
- Appropriate retention policies.

Never expose:

- Complete donor contact lists to unauthorized users.
- Private case details before authorization.
- Patient information in public notifications.
- Donor phone numbers in analytics.
- Credentials in source code.
- Sensitive data in CloudWatch logs.

Use exclusively synthetic donor, patient, volunteer and beneficiary data for the public hackathon deployment.

Use clearly non-contactable placeholders for demonstration phone numbers.

Do not upload actual FFI donor registers to Git, the public deployment or AI tools.

Do not use actual patient records in demonstrations.

Production use of real data requires organizational authorization, appropriate consent and privacy review.

Display a visible synthetic demonstration data indicator.

Accelerated escalation timers must be restricted to authorized administrators in the synthetic demo environment.

## 18. Repository structure and engineering standards

Inspect the existing repository first.

If starting from an empty repository, prefer:

frontend/
backend/
infrastructure/
shared/
tests/
docs/
scripts/

Use TypeScript across frontend and backend where practical.

Maintain:

- Clear module boundaries.
- Reusable UI components.
- Shared validation schemas where appropriate.
- Consistent API response formats.
- Centralized error handling.
- Environment variable validation.
- Structured logging.
- Example environment configuration.
- Synthetic seed scripts.
- Reproducible deployment commands.
- Architecture decision records.

Create .gitignore before committing generated dependencies or secrets.

Never commit:

- node_modules.
- AWS credentials.
- Environment secrets.
- Real donor records.
- Real patient information.
- Generated artifacts that should not be versioned.

Maintain genuine incremental commits.

Do not perform destructive Git operations without approval.

Do not push to a remote repository unless authorized.

## 19. Testing strategy

Use:

- Unit tests.
- Integration tests.
- Authorization tests.
- Concurrency tests.
- Playwright end-to-end tests.

Prioritize tests that prove actual engineering correctness.

### Mandatory Bloodline scenarios

Scenario A:

Admin creates a coordinator and volunteer. Coordinator assigns duty. A blood case is registered. Volunteer receives a notification, accepts, accesses the case, claims a donor, records an outcome and completes verified fulfillment.

Scenario B:

Two volunteers simultaneously attempt to claim the same donor within one case. Exactly one valid claim succeeds.

Scenario C:

Two separate cases simultaneously attempt to reserve the same donor. The global reservation prevents duplication.

Scenario D:

An expired call claim is taken over by another volunteer. The previous owner cannot update the newer claim.

Scenario E:

A donor agrees to donate. The temporary call lease expires, but the confirmed reservation remains protected.

Scenario F:

No volunteer accepts a case. The deadline expires and the coordinator receives one escalation event.

Scenario G:

Volunteer acceptance and escalation execute concurrently. The resulting state remains valid.

Scenario H:

A volunteer finds a donor through personal connections and registers that donor against the case.

Scenario I:

Donation verification is submitted twice. Fulfillment and donation history are updated only once.

Scenario J:

A multi-unit case experiences partial confirmation, donor withdrawal, replacement and verified completion.

Scenario K:

An unauthorized volunteer attempts to access private case information and is refused.

Scenario L:

A deactivated user attempts to use an existing authentication token and is refused.

Scenario M:

The same camp CSV is imported twice without duplicating donor history.

### Winter Essentials scenarios

Scenario N:

Two concurrent reservations attempt to allocate more stock than available. The system prevents over-allocation.

Scenario O:

A distribution task is partially completed. Remaining reserved inventory is returned correctly.

Scenario P:

A reservation is cancelled and stock becomes available again.

### Additional verification

- Test notification retries.
- Test failed schedule creation recovery.
- Test case cancellation cleanup.
- Test donor identity ambiguity.
- Test administrative role changes.
- Verify sensitive data does not appear in logs.
- Verify desktop and mobile layouts.
- Verify the deployed AWS environment, not only local mocks.

Use an explicitly labelled accelerated escalation timer for the demonstration.

Production default remains 60 minutes.

## 20. Implementation priorities

The project must be developed through milestone gates.

Do not build numerous incomplete modules simultaneously.

### Tier 1 — Mandatory core platform

- AWS infrastructure foundation.
- Authentication and MFA.
- Admin, coordinator and volunteer roles.
- Admin member management.
- Role-aware application shell.
- Premium basic dashboard.
- Volunteer duty roster.
- Donor registry.
- Blood case registration.
- Volunteer notifications.
- Acceptance and decline.
- Authorized collaborative case workspace.
- Explainable donor ranking.
- Global donor reservations.
- Call outcomes.
- External donor registration.
- Manual WhatsApp sharing.
- One-hour coordinator escalation.
- Verified donation fulfillment.
- Critical tests.
- Live AWS deployment.

### Tier 2 — Important organizational functionality

- Historical donor CSV import.
- Donor deduplication.
- Blood camp records.
- Donor-centric donation history.
- Blood bank coordination.
- Winter readiness indicators.
- Basic impact analytics.
- Improved roster management.

### Tier 3 — Winter Essentials MVP

- Community registration.
- Community requirement registration.
- Inventory management.
- Shortage analysis.
- Explainable allocation.
- Coordinator approval.
- Atomic inventory reservations.
- Distribution tasks.
- Distribution completion.

### Tier 4 — Optional enhancements

- Advanced collection drive management.
- Advanced historical analytics.
- Stalled-case monitoring.
- Additional reminders.
- Advanced volunteer analytics.
- Native Excel import.
- PDF and CSV report exports.
- Dark mode.
- Additional visual refinements.

Do not prematurely abandon Tier 2 or Tier 3.

Measure actual implementation progress first.

If time becomes limited, prioritize a complete and secure Bloodline workflow over incomplete additional modules.

However, preserve a polished basic dashboard and external donor registration as core functionality.

Do not implement:

- Public donor registration.
- Public patient registration.
- Automated WhatsApp messaging.
- Mobile applications.
- Route optimization.
- AI chatbots.
- Additional FFI chapters.

## 21. Development effort allocation

Use approximate planning targets:

- 55%: AWS foundation and complete Bloodline workflow.
- 15%: Admin management, dashboard and frontend polish.
- 15%: Winter Essentials MVP.
- 15%: Testing, deployment, documentation and submission.

These are flexible targets.

Reallocate effort based on actual milestone completion.

Protect sufficient time for final testing and submission.

## 22. Development timeline

Current working date: December 17, 2026.

### December 17 — Foundation

- Verify local environment.
- Verify AWS account.
- Establish repository structure.
- Create concise project documentation.
- Deploy minimal AWS infrastructure.
- Implement authentication.
- Implement admin management.
- Establish the design system.
- Implement duty roster and donor registry foundations.
- Begin case registration and notifications.

### December 18 — Bloodline

- Complete case registration.
- Complete notifications and acceptance.
- Complete collaborative workspace.
- Implement ranking.
- Implement global donor reservations.
- Implement external donor registration.
- Implement call outcomes.
- Implement verified fulfillment.
- Implement escalation.
- Run critical tests.
- Verify deployed workflow.

### December 19 — Organizational functionality

- Complete remaining Bloodline issues.
- Implement CSV import and camp history.
- Implement winter readiness indicators.
- Improve dashboard.
- Implement Winter Essentials MVP if Bloodline is stable.
- Run integration and concurrency tests.
- Refine UI.

### December 20 — Finalization

- Complete critical bug fixes.
- Conduct security review.
- Conduct code review.
- Verify AWS deployment.
- Verify synthetic seed data.
- Complete documentation.
- Prepare architecture diagrams.
- Record demonstration.
- Complete submission before the internal 8 PM target.

This timeline is a target, not a guarantee.

Rebaseline it based on actual available hours.

Stop adding features sufficiently early to protect submission time.

## 23. Hackathon demonstration

Prepare a compelling demonstration within the official video duration limit.

### Scenario 1 — Collaborative blood emergency

Show:

- Blood case registration.
- Automatic duty volunteer notifications.
- Volunteer acceptance.
- Authorized private case workspace.
- Ranked donor recommendations.
- Two volunteers attempting to claim the same donor.
- Global concurrency protection.
- External donor discovery.
- Verified case fulfillment.

### Scenario 2 — Winter escalation

Show:

- Reduced winter donor and volunteer availability.
- A blood case with no accepting volunteers.
- Explicitly labelled accelerated timer.
- Automatic coordinator notification.
- Coordinator intervention.
- Blood bank coordination.

### Scenario 3 — Winter Essentials

If implemented and tested, show:

- Community requirements.
- Limited blanket inventory.
- Explainable allocation recommendations.
- Atomic reservations.
- Distribution task completion.

Conclude with the polished organization impact dashboard.

Explain:

- Why the problem matters.
- Why winter makes it harder.
- How FFI currently operates.
- How the platform improves coordination.
- Why AWS is meaningful.
- How concurrency correctness is achieved.
- How organizational ownership survives leadership transitions.

Do not demonstrate unimplemented features.

Do not fabricate operational impact.

Use synthetic data throughout.

## 24. Required final deliverables

Produce:

- Working application.
- Public GitHub repository suitable for submission.
- Reproducible AWS infrastructure.
- Live deployed frontend.
- Live backend.
- Synthetic demonstration accounts.
- Synthetic seed data.
- Automated tests.
- Architecture diagram.
- README.
- Setup instructions.
- Deployment instructions.
- API documentation.
- Data model.
- Security considerations.
- Known limitations.
- AI tools disclosure.
- Hackathon writeup.
- Demonstration script.
- Submission checklist.

The README should clearly explain:

- Problem.
- Solution.
- Winter relevance.
- Features.
- Architecture.
- AWS service roles.
- Engineering decisions.
- Concurrency guarantees.
- Security considerations.
- Local setup.
- Deployment.
- Testing.
- Demo credentials or a safe method of obtaining them.
- Known limitations.
- Future roadmap.

## 25. Working instructions

Be efficient with time and context.

Do not repeatedly restate the entire specification.

Do not create another enormous planning report.

Use persistent documentation as the source of truth.

For each implementation milestone:

1. Identify the required changes.
2. Implement the smallest complete vertical slice.
3. Run relevant tests.
4. Inspect the actual UI where applicable.
5. Verify the deployed environment when appropriate.
6. Record the result in PROGRESS.md.
7. Create a genuine incremental Git commit.
8. Proceed to the next milestone.

Do not claim a feature is complete unless verified.

Distinguish clearly between:

- Implemented.
- Tested locally.
- Tested on AWS.
- Partially implemented.
- Planned.
- Blocked.

Ask for human intervention only when necessary for:

- Credentials.
- AWS account authorization.
- Billing decisions.
- Missing permissions.
- Irreversible actions.
- Significant architecture changes.
- Operational policies requiring FFI confirmation.

Make reasonable documented assumptions for reversible implementation decisions.

Do not ask for approval for every routine code change.

## 26. Immediate action

Start by inspecting the actual VS Code workspace and local environment.

Then:

1. Verify the official hackathon rules.
2. Verify installed tools and plugins.
3. Verify AWS account identity and deployment prerequisites.
4. Identify genuine blockers.
5. Create the essential project documentation.
6. Validate the proposed DynamoDB access patterns and transaction boundaries.
7. Define the final authorization matrix.
8. Define case and reservation state machines.
9. Establish the frontend design direction.
10. Produce a concise, realistic milestone plan.

The major product decisions have already been approved.

The approved architectural direction is:

- Modular AWS serverless monolith.
- React and TypeScript frontend.
- Cognito authentication with TOTP.
- Backend-authoritative permissions.
- DynamoDB transactional resource allocation.
- Global donor reservations.
- EventBridge escalation with reconciliation.
- SES and persistent in-app notifications.
- CDK infrastructure.
- Bloodline-first implementation.
- Premium dashboard from the beginning.
- Winter Essentials after the core Bloodline workflow.
- Synthetic data exclusively.

The remaining decisions should concern implementation details, not another round of product brainstorming.

Present a concise initial plan and any genuine blockers.

After approval, begin implementation immediately.

The goal is a reliable, deployed, secure, visually exceptional and demonstrable product.

Proceed.