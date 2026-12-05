/**
 * Demo dataset blueprint: a Wide World Importers–style sales & supply-chain
 * warehouse plus a small marketing database. Column spec format:
 *   "name type [pk] [uq] [null] [fk=schema.table.column]"
 */

export interface TableBlueprint {
	name: string;
	description: string;
	columns: string[];
	/** The business concept this table represents. Omit for junction tables. */
	term?: {
		name: string;
		description: string;
		synonyms?: string[];
		/** 0 = pending, 1 = partial, 2 = certified */
		cert: 0 | 1 | 2;
		owner?: string;
	};
	view?: boolean;
	junction?: boolean;
}

export interface DatabaseBlueprint {
	name: string;
	dialect: string;
	description: string;
	connection: Record<string, unknown>;
	schemas: { name: string; description: string; tables: TableBlueprint[] }[];
}

export const wwi: DatabaseBlueprint = {
	name: 'wideworldimporters',
	dialect: 'postgres',
	description:
		'Wide World Importers: wholesale novelty-goods importer and distributor. Sales, purchasing and warehouse operations.',
	connection: {
		type: 'postgres',
		host: 'pg.internal',
		port: 5432,
		database: 'wideworldimporters',
		user: 'ontology_reader',
		schemas: ['application', 'sales', 'purchasing', 'warehouse'],
	},
	schemas: [
		{
			name: 'application',
			description: 'Shared reference data: geography, people, delivery and payment methods.',
			tables: [
				{
					name: 'countries',
					description: 'Countries with population, continent and region.',
					columns: [
						'countryid int pk',
						'countryname text uq',
						'formalname text',
						'isoalpha3code text',
						'continent text',
						'region text',
						'subregion text',
						'latestrecordedpopulation bigint null',
					],
					term: {
						name: 'Country',
						description:
							'A sovereign country used for customer and supplier addresses, with continent and region groupings.',
						synonyms: ['Nation'],
						cert: 2,
						owner: 'g-ref',
					},
				},
				{
					name: 'stateprovinces',
					description: 'States and provinces within countries, with sales territory.',
					columns: [
						'stateprovinceid int pk',
						'stateprovincecode text',
						'stateprovincename text',
						'countryid int fk=application.countries.countryid',
						'salesterritory text',
						'latestrecordedpopulation bigint null',
					],
					term: {
						name: 'State Province',
						description:
							'A first-level administrative region (state or province) and the sales territory it belongs to.',
						synonyms: ['State', 'Province', 'Region'],
						cert: 2,
						owner: 'g-ref',
					},
				},
				{
					name: 'cities',
					description: 'Cities used for delivery and postal addresses.',
					columns: [
						'cityid int pk',
						'cityname text',
						'stateprovinceid int fk=application.stateprovinces.stateprovinceid',
						'latestrecordedpopulation bigint null',
					],
					term: {
						name: 'City',
						description: 'A city used in customer, supplier and delivery addresses.',
						synonyms: ['Town'],
						cert: 1,
						owner: 'g-ref',
					},
				},
				{
					name: 'people',
					description: 'Employees and contacts for customers and suppliers.',
					columns: [
						'personid int pk',
						'fullname text',
						'preferredname text',
						'issalesperson bool',
						'isemployee bool',
						'phonenumber text null',
						'emailaddress text null',
						'logonname text',
					],
					term: {
						name: 'Person',
						description:
							'An individual: an employee, salesperson or a primary/alternate contact for a customer or supplier.',
						synonyms: ['Contact', 'Employee', 'Salesperson'],
						cert: 1,
						owner: 'u-priya',
					},
				},
				{
					name: 'deliverymethods',
					description: 'Ways goods can be delivered to customers.',
					columns: ['deliverymethodid int pk', 'deliverymethodname text uq'],
					term: {
						name: 'Delivery Method',
						description: 'How goods are delivered, such as courier, post or customer collect.',
						synonyms: ['Shipping Method'],
						cert: 0,
					},
				},
				{
					name: 'paymentmethods',
					description: 'Ways customers and suppliers pay.',
					columns: ['paymentmethodid int pk', 'paymentmethodname text uq'],
					term: {
						name: 'Payment Method',
						description: 'How a payment is made, such as cash, check or EFT.',
						cert: 0,
					},
				},
				{
					name: 'transactiontypes',
					description: 'Types of customer, supplier and stock transactions.',
					columns: ['transactiontypeid int pk', 'transactiontypename text uq'],
					term: {
						name: 'Transaction Type',
						description:
							'Classifies a financial or stock transaction, e.g. Customer Invoice, Supplier Invoice, Stock Issue.',
						cert: 1,
					},
				},
				{
					name: 'systemparameters',
					description: 'Company-wide settings such as the delivery address.',
					columns: [
						'systemparameterid int pk',
						'deliveryaddressline1 text',
						'deliverycityid int fk=application.cities.cityid',
						'deliverypostalcode text',
						'applicationsettings text',
					],
					term: {
						name: 'System Parameter',
						description: 'Company-level configuration, including the head-office delivery address.',
						cert: 0,
					},
				},
			],
		},
		{
			name: 'sales',
			description: 'Customers, orders, invoices and customer financial transactions.',
			tables: [
				{
					name: 'buyinggroups',
					description: 'Groups of customers that buy together for better pricing.',
					columns: ['buyinggroupid int pk', 'buyinggroupname text uq'],
					term: {
						name: 'Buying Group',
						description: 'A purchasing consortium whose member customers share negotiated pricing.',
						synonyms: ['Purchasing Group'],
						cert: 1,
						owner: 'g-sales',
					},
				},
				{
					name: 'customercategories',
					description: 'Categories for customers, e.g. novelty shop, supermarket.',
					columns: ['customercategoryid int pk', 'customercategoryname text uq'],
					term: {
						name: 'Customer Category',
						description:
							'The kind of business a customer is, such as Novelty Shop, Supermarket or Corporate.',
						synonyms: ['Customer Segment'],
						cert: 2,
						owner: 'g-sales',
					},
				},
				{
					name: 'customers',
					description: 'Main entity table for customers (organizations or individuals).',
					columns: [
						'customerid int pk',
						'customername text uq',
						'billtocustomerid int fk=sales.customers.customerid',
						'customercategoryid int fk=sales.customercategories.customercategoryid',
						'buyinggroupid int null fk=sales.buyinggroups.buyinggroupid',
						'primarycontactpersonid int fk=application.people.personid',
						'deliverymethodid int fk=application.deliverymethods.deliverymethodid',
						'deliverycityid int fk=application.cities.cityid',
						'creditlimit numeric null',
						'accountopeneddate date',
						'standarddiscountpercentage numeric',
						'isoncredithold bool',
						'paymentdays int',
						'phonenumber text',
						'websiteurl text',
					],
					term: {
						name: 'Customer',
						description:
							'An organization or individual that buys goods from Wide World Importers, with billing, credit and delivery details.',
						synonyms: ['Client', 'Account', 'Buyer'],
						cert: 2,
						owner: 'g-sales',
					},
				},
				{
					name: 'orders',
					description: 'Customer orders, with dates, salesperson and picking status.',
					columns: [
						'orderid int pk',
						'customerid int fk=sales.customers.customerid',
						'salespersonpersonid int fk=application.people.personid',
						'contactpersonid int fk=application.people.personid',
						'orderdate date',
						'expecteddeliverydate date',
						'customerpurchaseordernumber text null',
						'isundersupplybackordered bool',
						'pickingcompletedwhen timestamp null',
						'comments text null',
					],
					term: {
						name: 'Order',
						description:
							'A customer order including its dates, delivery details, comments, and processing metadata.',
						synonyms: ['Sales Order', 'Customer Order'],
						cert: 1,
						owner: 'g-sales',
					},
				},
				{
					name: 'orderlines',
					description: 'Line items on customer orders.',
					columns: [
						'orderlineid int pk',
						'orderid int fk=sales.orders.orderid',
						'stockitemid int fk=warehouse.stockitems.stockitemid',
						'description text',
						'packagetypeid int fk=warehouse.packagetypes.packagetypeid',
						'quantity int',
						'unitprice numeric null',
						'taxrate numeric',
						'pickedquantity int',
					],
					term: {
						name: 'Order Line',
						description:
							'A single product line on a customer order: stock item, quantity, price and picking progress.',
						synonyms: ['Order Item'],
						cert: 0,
						owner: 'g-sales',
					},
				},
				{
					name: 'invoices',
					description: 'Invoices issued to customers when orders ship.',
					columns: [
						'invoiceid int pk',
						'customerid int fk=sales.customers.customerid',
						'billtocustomerid int fk=sales.customers.customerid',
						'orderid int null fk=sales.orders.orderid',
						'deliverymethodid int fk=application.deliverymethods.deliverymethodid',
						'salespersonpersonid int fk=application.people.personid',
						'invoicedate date',
						'customerpurchaseordernumber text',
						'iscreditnote bool',
						'totaldryitems int',
						'totalchilleritems int',
						'confirmeddeliverytime timestamp null',
						'returneddeliverydata text null',
					],
					term: {
						name: 'Invoice',
						description:
							'A bill issued to a customer for a shipped order, including delivery confirmation details.',
						synonyms: ['Bill', 'Sales Invoice'],
						cert: 2,
						owner: 'g-finance',
					},
				},
				{
					name: 'invoicelines',
					description: 'Line items on invoices, with pricing, tax and profit.',
					columns: [
						'invoicelineid int pk',
						'invoiceid int fk=sales.invoices.invoiceid',
						'stockitemid int fk=warehouse.stockitems.stockitemid',
						'description text',
						'packagetypeid int fk=warehouse.packagetypes.packagetypeid',
						'quantity int',
						'unitprice numeric',
						'taxrate numeric',
						'taxamount numeric',
						'lineprofit numeric',
						'extendedprice numeric',
					],
					term: {
						name: 'Invoice Line',
						description:
							'A product line on an invoice with quantity, unit price, tax, line profit and extended price. The source of revenue.',
						synonyms: ['Invoice Item', 'Revenue Line'],
						cert: 1,
						owner: 'g-finance',
					},
				},
				{
					name: 'specialdeals',
					description: 'Special pricing for customers, buying groups or stock groups.',
					columns: [
						'specialdealid int pk',
						'stockitemid int null fk=warehouse.stockitems.stockitemid',
						'customerid int null fk=sales.customers.customerid',
						'buyinggroupid int null fk=sales.buyinggroups.buyinggroupid',
						'customercategoryid int null fk=sales.customercategories.customercategoryid',
						'stockgroupid int null fk=warehouse.stockgroups.stockgroupid',
						'dealdescription text',
						'startdate date',
						'enddate date',
						'discountpercentage numeric null',
					],
					term: {
						name: 'Special Deal',
						description: 'A time-bound discount for a customer, buying group, category or product group.',
						synonyms: ['Promotion', 'Discount'],
						cert: 0,
					},
				},
				{
					name: 'customertransactions',
					description: 'Financial transactions for customers: invoices, payments, adjustments.',
					columns: [
						'customertransactionid int pk',
						'customerid int fk=sales.customers.customerid',
						'transactiontypeid int fk=application.transactiontypes.transactiontypeid',
						'invoiceid int null fk=sales.invoices.invoiceid',
						'paymentmethodid int null fk=application.paymentmethods.paymentmethodid',
						'transactiondate date',
						'amountexcludingtax numeric',
						'taxamount numeric',
						'transactionamount numeric',
						'outstandingbalance numeric',
						'isfinalized bool',
					],
					term: {
						name: 'Customer Transaction',
						description:
							'A financial movement on a customer account such as an invoice, payment or adjustment, with the outstanding balance.',
						synonyms: ['AR Transaction', 'Receivable'],
						cert: 1,
						owner: 'g-finance',
					},
				},
			],
		},
		{
			name: 'purchasing',
			description: 'Suppliers, purchase orders and supplier financial transactions.',
			tables: [
				{
					name: 'suppliercategories',
					description: 'Categories for suppliers.',
					columns: ['suppliercategoryid int pk', 'suppliercategoryname text uq'],
					term: {
						name: 'Supplier Category',
						description: 'The kind of supplier, such as Novelty Goods Supplier or Packaging Supplier.',
						cert: 0,
						owner: 'g-supply',
					},
				},
				{
					name: 'suppliers',
					description: 'Main entity table for suppliers.',
					columns: [
						'supplierid int pk',
						'suppliername text uq',
						'suppliercategoryid int fk=purchasing.suppliercategories.suppliercategoryid',
						'primarycontactpersonid int fk=application.people.personid',
						'deliverymethodid int null fk=application.deliverymethods.deliverymethodid',
						'deliverycityid int fk=application.cities.cityid',
						'supplierreference text null',
						'bankaccountname text null',
						'bankaccountnumber text null',
						'paymentdays int',
						'phonenumber text',
						'websiteurl text',
					],
					term: {
						name: 'Supplier',
						description:
							'A company that supplies stock items to Wide World Importers, with banking and delivery details.',
						synonyms: ['Vendor'],
						cert: 2,
						owner: 'g-supply',
					},
				},
				{
					name: 'purchaseorders',
					description: 'Purchase orders placed with suppliers.',
					columns: [
						'purchaseorderid int pk',
						'supplierid int fk=purchasing.suppliers.supplierid',
						'orderdate date',
						'deliverymethodid int fk=application.deliverymethods.deliverymethodid',
						'contactpersonid int fk=application.people.personid',
						'expecteddeliverydate date null',
						'supplierreference text null',
						'isorderfinalized bool',
					],
					term: {
						name: 'Purchase Order',
						description: 'An order placed with a supplier to replenish stock.',
						synonyms: ['PO'],
						cert: 1,
						owner: 'g-supply',
					},
				},
				{
					name: 'purchaseorderlines',
					description: 'Line items on purchase orders.',
					columns: [
						'purchaseorderlineid int pk',
						'purchaseorderid int fk=purchasing.purchaseorders.purchaseorderid',
						'stockitemid int fk=warehouse.stockitems.stockitemid',
						'orderedouters int',
						'description text',
						'receivedouters int',
						'packagetypeid int fk=warehouse.packagetypes.packagetypeid',
						'expectedunitpriceperouter numeric null',
						'lastreceiptdate date null',
						'isorderlinefinalized bool',
					],
					term: {
						name: 'Purchase Order Line',
						description: 'A stock item line on a purchase order with ordered and received outer quantities.',
						cert: 0,
						owner: 'g-supply',
					},
				},
				{
					name: 'suppliertransactions',
					description: 'Financial transactions for suppliers.',
					columns: [
						'suppliertransactionid int pk',
						'supplierid int fk=purchasing.suppliers.supplierid',
						'transactiontypeid int fk=application.transactiontypes.transactiontypeid',
						'purchaseorderid int null fk=purchasing.purchaseorders.purchaseorderid',
						'paymentmethodid int null fk=application.paymentmethods.paymentmethodid',
						'supplierinvoicenumber text null',
						'transactiondate date',
						'amountexcludingtax numeric',
						'taxamount numeric',
						'transactionamount numeric',
						'outstandingbalance numeric',
						'isfinalized bool',
					],
					term: {
						name: 'Supplier Transaction',
						description:
							'A financial movement on a supplier account: supplier invoices, payments and adjustments.',
						synonyms: ['AP Transaction', 'Payable'],
						cert: 0,
						owner: 'g-finance',
					},
				},
			],
		},
		{
			name: 'warehouse',
			description: 'Stock items, holdings, stock movements and cold-chain telemetry.',
			tables: [
				{
					name: 'colors',
					description: 'Colors available for stock items.',
					columns: ['colorid int pk', 'colorname text uq'],
					term: {
						name: 'Color',
						description: 'A product color option for stock items.',
						synonyms: ['Colour'],
						cert: 2,
					},
				},
				{
					name: 'packagetypes',
					description: 'Ways stock items can be packaged, e.g. box, carton, pallet.',
					columns: ['packagetypeid int pk', 'packagetypename text uq'],
					term: {
						name: 'Package Type',
						description: 'A unit of packaging such as Each, Packet, Box, Carton or Pallet.',
						synonyms: ['Packaging', 'Unit of Measure'],
						cert: 1,
					},
				},
				{
					name: 'stockgroups',
					description: 'Groups for categorizing stock items, e.g. novelty items, clothing.',
					columns: ['stockgroupid int pk', 'stockgroupname text uq'],
					term: {
						name: 'Stock Group',
						description: 'A product category such as Novelty Items, Clothing, Toys or Computing Novelties.',
						synonyms: ['Product Category', 'Product Group'],
						cert: 1,
						owner: 'g-supply',
					},
				},
				{
					name: 'stockitems',
					description: 'Main entity table for stock items (products).',
					columns: [
						'stockitemid int pk',
						'stockitemname text uq',
						'supplierid int fk=purchasing.suppliers.supplierid',
						'colorid int null fk=warehouse.colors.colorid',
						'unitpackageid int fk=warehouse.packagetypes.packagetypeid',
						'outerpackageid int fk=warehouse.packagetypes.packagetypeid',
						'brand text null',
						'size text null',
						'leadtimedays int',
						'quantityperouter int',
						'ischillerstock bool',
						'barcode text null',
						'taxrate numeric',
						'unitprice numeric',
						'recommendedretailprice numeric null',
						'typicalweightperunit numeric',
						'marketingcomments text null',
					],
					term: {
						name: 'Stock Item',
						description:
							'A product that Wide World Importers buys and sells, with pricing, packaging, lead time and supplier.',
						synonyms: ['Product', 'SKU', 'Item'],
						cert: 1,
						owner: 'g-supply',
					},
				},
				{
					name: 'stockitemstockgroups',
					description: 'Which stock groups each stock item belongs to.',
					junction: true,
					columns: [
						'stockitemstockgroupid int pk',
						'stockitemid int fk=warehouse.stockitems.stockitemid',
						'stockgroupid int fk=warehouse.stockgroups.stockgroupid',
					],
				},
				{
					name: 'stockitemholdings',
					description:
						'Non-temporal attributes for stock items: on-hand quantity, bin location, reorder levels.',
					columns: [
						'stockitemid int pk fk=warehouse.stockitems.stockitemid',
						'quantityonhand int',
						'binlocation text',
						'laststocktakequantity int',
						'lastcostprice numeric',
						'reorderlevel int',
						'targetstocklevel int',
					],
					term: {
						name: 'Stock Item Holding',
						description:
							'Current inventory position for a stock item: quantity on hand, bin location and reorder thresholds.',
						synonyms: ['Inventory', 'Stock on Hand'],
						cert: 0,
						owner: 'g-supply',
					},
				},
				{
					name: 'stockitemtransactions',
					description: 'Movements of stock items: receipts, sales, write-offs.',
					columns: [
						'stockitemtransactionid int pk',
						'stockitemid int fk=warehouse.stockitems.stockitemid',
						'transactiontypeid int fk=application.transactiontypes.transactiontypeid',
						'customerid int null fk=sales.customers.customerid',
						'invoiceid int null fk=sales.invoices.invoiceid',
						'supplierid int null fk=purchasing.suppliers.supplierid',
						'purchaseorderid int null fk=purchasing.purchaseorders.purchaseorderid',
						'transactionoccurredwhen timestamp',
						'quantity numeric',
					],
					term: {
						name: 'Stock Item Transaction',
						description: 'A movement of stock in or out of the warehouse: receipt, issue, sale or write-off.',
						synonyms: ['Stock Movement'],
						cert: 0,
						owner: 'g-supply',
					},
				},
				{
					name: 'vehicletemperatures',
					description: 'Telemetry from refrigerated delivery vehicles.',
					columns: [
						'vehicletemperatureid bigint pk',
						'vehicleregistration text',
						'chillersensornumber int',
						'recordedwhen timestamp',
						'temperature numeric',
						'iscompressed bool',
					],
					term: {
						name: 'Vehicle Temperature',
						description: 'A temperature reading from a chiller sensor in a delivery vehicle.',
						cert: 0,
					},
				},
				{
					name: 'coldroomtemperatures',
					description: 'Temperature readings from warehouse cold rooms.',
					columns: [
						'coldroomtemperatureid bigint pk',
						'coldroomsensornumber int',
						'recordedwhen timestamp',
						'temperature numeric',
					],
					term: {
						name: 'Cold Room Temperature',
						description: 'A temperature reading from a warehouse cold-room sensor.',
						cert: 0,
					},
				},
				{
					name: 'v_stock_on_hand',
					description: 'View joining stock items to their current holdings and reorder status.',
					view: true,
					columns: [
						'stockitemid int',
						'stockitemname text',
						'quantityonhand int',
						'reorderlevel int',
						'needs_reorder bool',
					],
				},
			],
		},
	],
};

export const marketing: DatabaseBlueprint = {
	name: 'marketing_analytics',
	dialect: 'snowflake',
	description: 'Campaign performance, paid media spend and web analytics from the marketing data platform.',
	connection: {
		type: 'snowflake',
		account: 'acme-analytics',
		warehouse: 'MKT_WH',
		database: 'MARKETING_ANALYTICS',
		user: 'svc_ontology',
		schemas: ['core'],
	},
	schemas: [
		{
			name: 'core',
			description: 'Curated marketing marts.',
			tables: [
				{
					name: 'campaigns',
					description: 'Marketing campaigns across channels.',
					columns: [
						'campaign_id text pk',
						'campaign_name text',
						'channel text',
						'objective text',
						'start_date date',
						'end_date date null',
						'budget_usd numeric',
						'owner_email text',
					],
					term: {
						name: 'Campaign',
						description:
							'A planned marketing initiative on one or more channels, with an objective and budget.',
						synonyms: ['Marketing Campaign'],
						cert: 1,
						owner: 'g-marketing',
					},
				},
				{
					name: 'ad_spend_daily',
					description: 'Daily paid media spend, impressions and clicks per campaign and stock item.',
					columns: [
						'spend_date date',
						'campaign_id text fk=core.campaigns.campaign_id',
						'stock_item_id int',
						'platform text',
						'impressions bigint',
						'clicks bigint',
						'spend_usd numeric',
					],
					term: {
						name: 'Ad Spend',
						description:
							'Money spent on paid media per day, campaign, platform and promoted product, with impressions and clicks.',
						synonyms: ['Media Spend', 'Advertising Cost'],
						cert: 0,
						owner: 'g-marketing',
					},
				},
				{
					name: 'leads',
					description: 'Inbound leads captured by campaigns.',
					columns: [
						'lead_id text pk',
						'campaign_id text fk=core.campaigns.campaign_id',
						'created_at timestamp',
						'company_name text',
						'contact_email text',
						'country text',
						'lead_score int',
						'status text',
					],
					term: {
						name: 'Lead',
						description:
							'A prospective customer captured by a campaign, with qualification score and status.',
						synonyms: ['Prospect'],
						cert: 0,
						owner: 'g-marketing',
					},
				},
				{
					name: 'web_sessions',
					description: 'Website sessions with attribution to campaigns.',
					columns: [
						'session_id text pk',
						'campaign_id text null fk=core.campaigns.campaign_id',
						'started_at timestamp',
						'landing_page text',
						'device_type text',
						'pageviews int',
						'converted bool',
					],
					term: {
						name: 'Web Session',
						description: 'A visit to the website, attributed to a campaign when it came from a tracked link.',
						synonyms: ['Visit'],
						cert: 0,
						owner: 'g-marketing',
					},
				},
				{
					name: 'email_events',
					description: 'Email sends, opens and clicks.',
					columns: [
						'event_id text pk',
						'campaign_id text fk=core.campaigns.campaign_id',
						'lead_id text null fk=core.leads.lead_id',
						'event_type text',
						'event_at timestamp',
					],
					term: {
						name: 'Email Event',
						description: 'An email interaction (send, open, click, bounce) for a campaign and lead.',
						cert: 0,
						owner: 'g-marketing',
					},
				},
			],
		},
	],
};

export const blueprints = [wwi, marketing];

/** Sample values for columns, keyed by "table.column". */
export const sampleValues: Record<string, string[]> = {
	'countries.countryname': ['United States', 'Canada', 'Mexico', 'United Kingdom', 'Germany'],
	'countries.continent': ['North America', 'Europe', 'Asia', 'Oceania'],
	'stateprovinces.stateprovincename': ['Pennsylvania', 'California', 'Texas', 'New York', 'Ohio'],
	'stateprovinces.stateprovincecode': ['PA', 'CA', 'TX', 'NY', 'OH'],
	'stateprovinces.salesterritory': ['Mideast', 'Far West', 'Southwest', 'Great Lakes', 'Plains'],
	'cities.cityname': ['Philadelphia', 'Pittsburgh', 'Sacramento', 'Austin', 'Columbus'],
	'people.fullname': ['Kayla Woodcock', 'Hudson Onslow', 'Isabella Rupp', 'Eva Muirden'],
	'people.emailaddress': ['kaylaw@wideworldimporters.com', 'hudsono@wideworldimporters.com'],
	'people.phonenumber': ['(415) 555-0102', '(415) 555-0103'],
	'deliverymethods.deliverymethodname': [
		'Post',
		'Courier',
		'Delivery Van',
		'Customer Collect',
		'Chilled Van',
	],
	'paymentmethods.paymentmethodname': ['Cash', 'Check', 'Credit-Card', 'EFT'],
	'transactiontypes.transactiontypename': [
		'Customer Invoice',
		'Customer Payment Received',
		'Supplier Invoice',
		'Stock Issue',
		'Stock Receipt',
	],
	'buyinggroups.buyinggroupname': ['Tailspin Toys', 'Wingtip Toys'],
	'customercategories.customercategoryname': [
		'Novelty Shop',
		'Supermarket',
		'Computer Store',
		'Gift Store',
		'Corporate',
	],
	'customers.customername': [
		'Tailspin Toys (Head Office)',
		'Wingtip Toys (Sylvanite, MT)',
		'Eric Torres',
		'Aakriti Byrraju',
	],
	'customers.phonenumber': ['(308) 555-0100', '(406) 555-0100'],
	'customers.creditlimit': ['1000.00', '2500.00', '5000.00'],
	'orders.orderdate': ['2015-06-01', '2015-06-14', '2016-01-03'],
	'invoices.invoicedate': ['2015-06-02', '2015-06-15', '2016-01-04'],
	'invoicelines.description': [
		'USB food flash drive - sushi roll',
		'"The Gu" red shirt XML tag t-shirt (White) 3XL',
		'Developer joke mug - old C developers never die (White)',
	],
	'invoicelines.extendedprice': ['196.27', '588.80', '41.40'],
	'invoicelines.lineprofit': ['85.00', '320.00', '13.20'],
	'specialdeals.dealdescription': ['10% off USB novelties for Wingtip Toys', 'Supermarket volume discount'],
	'suppliercategories.suppliercategoryname': [
		'Novelty Goods Supplier',
		'Toy Supplier',
		'Clothing Supplier',
		'Packaging Supplier',
	],
	'suppliers.suppliername': [
		'A Datum Corporation',
		'Contoso, Ltd.',
		'Fabrikam, Inc.',
		'Litware, Inc.',
		'Northwind Electric Cars',
	],
	'colors.colorname': ['Black', 'Blue', 'Red', 'White', 'Yellow'],
	'packagetypes.packagetypename': ['Each', 'Packet', 'Box', 'Carton', 'Pallet'],
	'stockgroups.stockgroupname': [
		'Novelty Items',
		'Clothing',
		'Mugs',
		'T-Shirts',
		'Computing Novelties',
		'USB Novelties',
		'Toys',
	],
	'stockitems.stockitemname': [
		'USB food flash drive - sushi roll',
		'USB missile launcher (Green)',
		'DBA joke mug - mind if I join you? (Black)',
		'Ride on toy sedan car (Red) 1/12 scale',
	],
	'stockitems.brand': ['Northwind'],
	'stockitems.size': ['S', 'M', 'L', 'XL', '1/12 scale'],
	'stockitemholdings.binlocation': ['L-1', 'L-2', 'C-3', 'D-1'],
	'vehicletemperatures.vehicleregistration': ['WWI-321-A', 'WWI-723-B'],
	'campaigns.channel': ['Paid Search', 'Paid Social', 'Email', 'Display'],
	'campaigns.campaign_name': ['Summer USB Novelties', 'Back to School Mugs', 'Holiday Toys 2015'],
	'ad_spend_daily.platform': ['Google Ads', 'Meta', 'LinkedIn'],
	'leads.status': ['new', 'qualified', 'converted', 'disqualified'],
	'web_sessions.device_type': ['desktop', 'mobile', 'tablet'],
	'email_events.event_type': ['send', 'open', 'click', 'bounce'],
};

/** Hand-written metrics (SQL attributes), keyed by term name. */
export const metrics: {
	term: string;
	name: string;
	description: string;
	expression: string;
	source: 'manual' | 'sql' | 'table' | 'bridgeTable';
	certified: boolean;
}[] = [
	{
		term: 'Invoice Line',
		name: 'revenue',
		description:
			'Recognised revenue: the sum of extended price across invoice lines, excluding credit notes.',
		expression:
			'SELECT SUM(il.extendedprice) AS revenue\nFROM sales.invoicelines il\nJOIN sales.invoices i ON il.invoiceid = i.invoiceid\nWHERE NOT i.iscreditnote',
		source: 'manual',
		certified: true,
	},
	{
		term: 'Invoice Line',
		name: 'gross_profit',
		description: 'Gross profit: sum of line profit across invoice lines.',
		expression: 'SELECT SUM(il.lineprofit) AS gross_profit\nFROM sales.invoicelines il',
		source: 'sql',
		certified: true,
	},
	{
		term: 'Invoice Line',
		name: 'gross_margin_pct',
		description: 'Gross margin as a percentage of revenue.',
		expression:
			'SELECT 100.0 * SUM(il.lineprofit) / NULLIF(SUM(il.extendedprice), 0) AS gross_margin_pct\nFROM sales.invoicelines il',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Invoice Line',
		name: 'units_sold',
		description: 'Total quantity of stock items invoiced.',
		expression: 'SELECT SUM(il.quantity) AS units_sold\nFROM sales.invoicelines il',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Order',
		name: 'average_order_value',
		description: 'Average order value: order line value (quantity × unit price) per distinct order.',
		expression:
			'SELECT SUM(ol.quantity * ol.unitprice) / COUNT(DISTINCT o.orderid) AS average_order_value\nFROM sales.orders o\nJOIN sales.orderlines ol ON ol.orderid = o.orderid',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Order',
		name: 'backorder_rate',
		description: 'Share of orders that were placed while under-supplied and back-ordered.',
		expression:
			'SELECT AVG(CASE WHEN o.isundersupplybackordered THEN 1.0 ELSE 0 END) AS backorder_rate\nFROM sales.orders o',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Customer Transaction',
		name: 'accounts_receivable',
		description: 'Outstanding customer balance across unfinalised transactions.',
		expression:
			'SELECT SUM(ct.outstandingbalance) AS accounts_receivable\nFROM sales.customertransactions ct\nWHERE NOT ct.isfinalized',
		source: 'manual',
		certified: true,
	},
	{
		term: 'Customer',
		name: 'active_customers',
		description: 'Customers with at least one invoice in the last 12 months of data.',
		expression:
			"SELECT COUNT(DISTINCT i.customerid) AS active_customers\nFROM sales.invoices i\nWHERE i.invoicedate >= (SELECT MAX(invoicedate) FROM sales.invoices) - INTERVAL '12 months'",
		source: 'manual',
		certified: false,
	},
	{
		term: 'Supplier Transaction',
		name: 'accounts_payable',
		description: 'Outstanding balance owed to suppliers.',
		expression:
			'SELECT SUM(st.outstandingbalance) AS accounts_payable\nFROM purchasing.suppliertransactions st\nWHERE NOT st.isfinalized',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Stock Item Holding',
		name: 'inventory_value',
		description: 'Value of stock on hand at last cost price.',
		expression:
			'SELECT SUM(h.quantityonhand * h.lastcostprice) AS inventory_value\nFROM warehouse.stockitemholdings h',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Stock Item Holding',
		name: 'items_below_reorder',
		description: 'Number of stock items whose quantity on hand is below their reorder level.',
		expression:
			'SELECT COUNT(*) AS items_below_reorder\nFROM warehouse.stockitemholdings h\nWHERE h.quantityonhand < h.reorderlevel',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Stock Item',
		name: 'stock_item_stock_groups',
		description: 'Bridge: links each stock item to the stock groups it belongs to.',
		expression:
			'SELECT si.stockitemid, sg.stockgroupname\nFROM warehouse.stockitemstockgroups sisg\nJOIN warehouse.stockitems si ON si.stockitemid = sisg.stockitemid\nJOIN warehouse.stockgroups sg ON sg.stockgroupid = sisg.stockgroupid',
		source: 'bridgeTable',
		certified: false,
	},
	{
		term: 'Ad Spend',
		name: 'total_ad_spend',
		description: 'Total paid media spend in USD.',
		expression: 'SELECT SUM(a.spend_usd) AS total_ad_spend\nFROM core.ad_spend_daily a',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Ad Spend',
		name: 'cost_per_click',
		description: 'Average cost per click across paid media.',
		expression:
			'SELECT SUM(a.spend_usd) / NULLIF(SUM(a.clicks), 0) AS cost_per_click\nFROM core.ad_spend_daily a',
		source: 'sql',
		certified: false,
	},
	{
		term: 'Lead',
		name: 'lead_conversion_rate',
		description: 'Share of leads that converted.',
		expression:
			"SELECT AVG(CASE WHEN l.status = 'converted' THEN 1.0 ELSE 0 END) AS lead_conversion_rate\nFROM core.leads l",
		source: 'manual',
		certified: false,
	},
];
