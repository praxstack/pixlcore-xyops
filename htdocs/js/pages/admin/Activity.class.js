// Admin Page -- Activity Log

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.ActivityLog = class ActivityLog extends Page.PageUtils {
	
	onInit() {
		// called once at page load
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('admin')) return true;
		
		if (!args) args = {};
		this.args = args;
		
		var title = config.ui.titles.activity_log;
		app.showSidebar(true);
		app.setHeaderTitle( '<i class="mdi mdi-history">&nbsp;</i>' + title );
		app.setWindowTitle( title );
		
		// this.loading();
		
		this.gosub_search(args);
		return true;
	}
	
	gosub_search(args) {
		// search activity db
		var self = this;
		var ui = config.ui.pages.ActivityLog;
		if (!args.offset) args.offset = 0;
		if (!args.limit) args.limit = config.items_per_page;
		
		// Sort the categories by their display titles without changing the catalog.
		var categories = sort_by( config.ui.list_list.concat(config.ui.menus.activity_category_menu_items), 'title' );
		categories[0] = { ...categories[0], group: config.ui.menu_bits.activity_categories };
		var action_items = config.ui.menus.activity_general_menu_items.concat(categories);
		
		var date_items = config.ui.menus.date_range_menu_items;
		
		var html = '';
		html += '<div class="box" style="border:none;">';
		html += '<div class="box_content" style="padding:20px;">';
			
			// search box
			html += '<div class="search_box" role="search">';
				html += '<i class="mdi mdi-magnify" onClick="$(\'#fe_sa_query\').focus()">&nbsp;</i>';
				html += this.getFormText({
					id: 'fe_sa_query',
					maxlength: 128,
					value: args.query || ''
				});
			html += '</div>';
			
			// options
			html += '<div class="form_grid four" style="margin-bottom:25px">';
				
				// action
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_action',
						label: '<i class="icon mdi mdi-script-text-outline">&nbsp;</i>' + ui.d_sa_action.label,
						content: this.getFormMenuSingle({
							id: 'fe_sa_action',
							options: [['', config.ui.menu_bits.any_type]].concat( action_items ),
							value: args.action || '',
							default_icon: '',
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// user
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_username',
						label: '<i class="icon mdi mdi-account">&nbsp;</i>' + ui.d_sa_username.label,
						content: this.getFormMenuSingle({
							id: 'fe_sa_username',
							options: [['', config.ui.menu_bits.any_user]].concat( app.users.map( function(user) {
								return { id: user.username, title: user.full_name, icon: user.icon || '' };
							} ) ),
							value: args.username || '',
							default_icon: 'account',
							'data-shrinkwrap': 1,
							'data-private': 1
						})
					});
				html += '</div>';
				
				// date
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_date',
						label: '<i class="icon mdi mdi-calendar-multiple">&nbsp;</i>' + ui.d_sa_date.label,
						content: this.getFormMenuSingle({
							id: 'fe_sa_date',
							options: date_items.map( function(item) { 
								return item[0] ? { id: item[0], title: item[1], icon: 'calendar-range' } : item; 
							} ),
							value: args.date,
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
				// sort
				html += '<div class="form_cell">';
					html += this.getFormRow({
						id: 'd_sa_sort',
						label: '<i class="icon mdi mdi-sort">&nbsp;</i>' + ui.d_sa_sort.label,
						content: this.getFormMenuSingle({
							id: 'fe_sa_sort',
							value: args.sort,
							'data-shrinkwrap': 1
						})
					});
				html += '</div>';
				
			html += '</div>'; // form_grid
		
		// buttons at bottom
		html += '<div class="box_buttons" style="padding:0">';
			html += `<div id="btn_search_opts" class="button" onClick="$P().toggleSearchOpts()"><i>&nbsp;</i><span>${config.ui.buttons.options}</span></div>`;
			html += `<div id="btn_sa_reset" class="button" style="display:none" onClick="$P().resetFilters()"><i class="mdi mdi-undo-variant">&nbsp;</i>${config.ui.buttons.reset}</div>`;
			html += `<div class="button primary" onClick="$P().navSearch()"><i class="mdi mdi-magnify">&nbsp;</i>${config.ui.buttons.search}</div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box_content
		html += '</div>'; // box
		
		html += '<div id="d_search_results"><div class="loading_container"><div class="loading"></div></div></div>';
		
		this.div.html( html ).buttonize();
		this.addPageDescription();
		
		var sargs = this.getSearchArgs();
		
		// MultiSelect.init( this.div.find('#fe_s_tags') );
		SingleSelect.init( this.div.find('#fe_sa_action, #fe_sa_username, #fe_sa_date, #fe_sa_sort') );
		// $('.header_search_widget').hide();
		this.setupSearchOpts();
		
		this.div.find('#fe_sa_action, #fe_sa_username, #fe_sa_date, #fe_sa_sort').on('change', function() {
			self.navSearch();
		});
		
		$('#fe_sa_query').on('keydown', function(event) {
			// capture enter key
			if (event.keyCode == 13) {
				event.preventDefault();
				self.navSearch();
			}
		});
		
		$('#fe_sa_query').focus();
		this.doSearch();
	}
	
	resetFilters() {
		// reset all filters to default and re-search
		Nav.go( this.selfNav({}) );
	}
	
	getSearchArgs() {
		// get form values, return search args object
		var self = this;
		var args = {};
		
		var query = this.div.find('#fe_sa_query').val().trim()
		if (query.length) args.query = query;
		
		['action', 'username', 'date'].forEach( function(key) {
			var value = self.div.find('#fe_sa_' + key).val();
			if (value) args[key] = value;
		} );
		
		var sort = this.div.find('#fe_sa_sort').val();
		if (sort != 'date_desc') args.sort = sort;
		
		if (!num_keys(args)) return null;
		
		return args;
	}
	
	navSearch() {
		// convert form into query and redirect
		app.clearError();
		
		var args = this.getSearchArgs();
		if (!args) {
			Nav.go( this.selfNav({}) );
			return;
		}
		
		Nav.go( this.selfNav(args) );
	}
	
	getSearchQuery(args) {
		// construct actual unbase simple query syntax
		var self = this;
		var query = args.query ? args.query.toString().toLowerCase().trim() : '';
		
		if (args.action && config.ui.activity_search_map[args.action]) {
			// each action is an alias -- lookup the individual actions for the query
			var re = new RegExp( config.ui.activity_search_map[args.action] || '.+' );
			var keys = [];
			for (var key in config.ui.activity_descriptions) {
				if (key.match(re)) keys.push( key );
			}
			if (args.action == 'alerts') keys.push('alert_new', 'alert_cleared'); // special keys, not in activity_descriptions
			if (keys.length) query += ' action:' + keys.join('|');
		}
		else if (args.action && args.action.match(/^(notice|warning|error|critical)$/)) {
			query += ' action:' + args.action;
		}
		
		if (args.username) {
			query += ' keywords:' + args.username.replace(/\W/g, '_');
		}
		
		if (args.date) {
			query += ' ' + this.getDateRangeQuery('date', args.date);
		}
		
		return query.trim();
	}
	
	doSearch() {
		// actually perform the search
		var args = this.args;
		var query = this.getSearchQuery(args);
		
		if (query) this.div.find('#btn_sa_reset').show();
		else this.div.find('#btn_sa_reset').hide();
		
		// compose search query
		var sopts = {
			query: query,
			offset: args.offset || 0,
			limit: args.limit || config.items_per_page,
		};
		
		switch (args.sort) {
			case 'date_asc':
				sopts.sort_by = '_id'; 
				sopts.sort_dir = 1;
			break;
			
			case 'date_desc':
				sopts.sort_by = '_id'; 
				sopts.sort_dir = -1;
			break;
		} // sort
		
		app.api.get( 'app/search_activity', sopts, this.receiveResults.bind(this) );
	}
	
	receiveResults(resp) {
		// receive search results
		var self = this;
		var $results = this.div.find('#d_search_results');
		var html = '';
		
		if (!this.active) return; // sanity
		
		this.lastSearchResp = resp;
		this.items = [];
		if (resp.rows) this.items = resp.rows;
		
		var grid_args = {
			id: 't_activity_log',
			resp: resp,
			offset: this.args.offset || 0,
			limit: this.args.limit,
			class: 'data_grid activity_grid',
			pagination_link: '$P().searchPaginate',
			primary: true
		};
		
		html += '<div class="box">';
		
		html += '<div class="box_title">';
			html += this.getSearchArgs() ? config.ui.titles.search_results : config.ui.titles.all_activity;
			html += '<div class="clear"></div>';
		html += '</div>';
		
		html += '<div class="box_content table">';
		
		var details_label = config.ui.buttons.details;
		html += this.getPaginatedGrid( grid_args, function(item, idx) {
			// figure out icon first
			if (!item.action) item.action = 'unknown';
			
			var item_type = '';
			for (var key in config.ui.activity_types) {
				var regexp = new RegExp(key);
				if (item.action.match(regexp)) {
					item_type = config.ui.activity_types[key];
					break;
				}
			}
			item._type = item_type;
			
			var search_key = '';
			for (var key in config.ui.activity_search_map) {
				var regexp = new RegExp( config.ui.activity_search_map[key] );
				if (item.action.match(regexp)) {
					search_key = key;
					break;
				}
			}
			
			// compose nice description
			var desc = item.description;
			var actions = [];
			var color = '';
			var click = '';
			
			// Use the same action for the description link and the Details button.
			var addDetailsAction = function(handler) {
				click = handler;
				actions.push(`<button class="link" onClick="${click}"><b>${details_label}</b></button>`);
			};
			
			// description template
			var template = config.ui.activity_descriptions[item.action];
			if (template) desc = substitute(template, item, false);
			else if (!desc) desc = config.ui.labels.no_description;
			item._desc = desc;
			
			// fudge username
			if (!item.username && item.user && item.user.username) item.username = item.user.username;
			
			switch (search_key) {
				
				case 'alerts':
					if (item.alert) {
						addDetailsAction(`$P().showActionReport(${idx},'alert')`);
					}
				break;
				
				case 'api_keys':
					if (item.api_key) {
						addDetailsAction(`$P().showActionReport(${idx},'api_key')`);
					}
				break;
				
				case 'categories':
					if (item.category) {
						addDetailsAction(`$P().showActionReport(${idx},'category')`);
					}
				break;
				
				case 'channels':
					if (item.channel) {
						addDetailsAction(`$P().showActionReport(${idx},'channel')`);
					}
				break;
				
				case 'events':
					if (item.event) {
						addDetailsAction(`$P().showActionReport(${idx},'event')`);
					}
				break;
				
				case 'jobs':
					addDetailsAction(`$P().showActionReport(${idx},'job')`);
				break;
				
				case 'groups':
					if (item.group) {
						addDetailsAction(`$P().showActionReport(${idx},'group')`);
					}
				break;
				
				case 'monitors':
					if (item.monitor) {
						addDetailsAction(`$P().showActionReport(${idx},'monitor')`);
					}
				break;
				
				case 'plugins':
					if (item.plugin) {
						addDetailsAction(`$P().showActionReport(${idx},'plugin')`);
					}
				break;
				
				case 'tags':
					if (item.tag) {
						addDetailsAction(`$P().showActionReport(${idx},'tag')`);
					}
				break;
				
				case 'web_hooks':
					if (item.web_hook) {
						addDetailsAction(`$P().showActionReport(${idx},'web_hook')`);
					}
				break;
				
				case 'buckets':
					if (item.bucket) {
						addDetailsAction(`$P().showActionReport(${idx},'bucket')`);
					}
				break;
				
				case 'secrets':
					if (item.secret) {
						addDetailsAction(`$P().showActionReport(${idx},'secret')`);
					}
				break;
				
				case 'tickets':
					if (item.ticket) {
						addDetailsAction(item.change ? `$P().showActionReport(${idx},'change')` : `$P().showActionReport(${idx},'ticket')`);
					}
				break;
				
				case 'users':
					if (item.user) {
						addDetailsAction(`$P().showActionReport(${idx},'user')`);
					}
				break;
				
				case 'servers':
					if (item.action.match(/^(server_update|server_watch)$/)) {
						addDetailsAction(`$P().showActionReport(${idx},'unused')`);
					}
					else actions.push(`<a href="#Servers?id=${item.server_id}"><b>${config.ui.links.go_to_server}</b></a>`);
				break;
				
				case 'terminals':
					// Keep runtime descriptions and interpolated server titles as plain text.
					if (template || item.description) desc = encode_entities(desc);
					addDetailsAction(`$P().showActionReport(${idx},'terminal')`);
				break;
				
			} // search_key
			
			switch (item.action) {
				// system
				case 'peer_command':
					addDetailsAction(`$P().showActionReport(${idx},'blarg')`);
				break;
				
				case 'state_update':
					addDetailsAction(`$P().showActionReport(${idx},'blarg')`);
				break;
				
				case 'internal_job':
					addDetailsAction(`$P().showInternalJobReport(${idx})`);
				break;
				
				case 'config_update':
					addDetailsAction(`$P().showActionReport(${idx},'blarg')`);
				break;
				
				// misc
				case 'error':
					desc = encode_entities( item.description );
					color = 'error';
					addDetailsAction(`$P().showActionReport(${idx},'unused')`);
				break;
				case 'warning':
					desc = encode_entities( item.description );
					color = 'warning';
					addDetailsAction(`$P().showActionReport(${idx},'unused')`);
				break;
				case 'critical':
					desc = encode_entities( item.description );
					color = 'critical';
					addDetailsAction(`$P().showActionReport(${idx},'unused')`);
				break;
				case 'notice':
					desc = encode_entities( item.description );
					addDetailsAction(`$P().showActionReport(${idx},'unused')`);
				break;
			} // action
			
			if (click) {
				desc = `<a class="link" onClick="${click}">${desc}</a>`;
			}
			
			var tds = [
				'<span title="' + self.getNiceDateTimeText(item.epoch, true) + '">' + self.getRelativeDateTime(item.epoch) + '</span>',
				'<div class="td_big" style="white-space:nowrap; font-weight:normal;"><i class="mdi mdi-' + item_type.icon + '">&nbsp;</i>' + item_type.label + '</div>',
				'' + desc + '',
				'' + self.getNiceUser(item.admin || item.username, true) + '',
				item.ip ? self.getNiceIP(item.ip) : (item.hostname ? app.formatHostname(item.hostname) : config.ui.labels.not_available),
				actions.join(' | ') || '&nbsp;'
			];
			if (color) tds.className = color;
			
			return tds;
		} ); // getPaginatedGrid
		
		html += '</div>'; // box_content
		html += '</div>'; // box
		
		$results.html( html );
	}
	
	searchPaginate(offset) {
		// special hook for intercepting pagination clicks
		this.args.offset = offset;
		
		var url = '#' + this.ID + (num_keys(this.args) ? compose_query_string(this.args) : '');
		history.pushState( null, '', url );
		Nav.loc = url.replace(/^\#/, '');
		
		this.div.find('#d_search_results .box_content').addClass('loading');
		this.doSearch();
	}
	
	showActionReport(idx, obj_key) {
		// pop dialog for any action
		// Keep privacy redaction local so reopening the dialog retains its data.
		var item = deep_copy_object(this.items[idx]);
		var labels = config.ui.pages.ActivityLog.report;
		var not_available = config.ui.labels.not_available;
		if (!item.ips) item.ips = [];
		
		var title = substitute( config.ui.titles.activity_details, { type: item._type.label } );
		title += ` <div class="dialog_title_widget mobile_hide"><span class="monospace">${this.getNiceCopyableID(item.id)}</span></div>`;
		var md = '';
		
		var private_mode = app.privacyMode();
		if (private_mode) {
			var redacted = config.ui.labels.redacted_emphasis;
			item.ips = [config.ui.labels.redacted_parens];
			item.headers = { [redacted]: redacted };
			item[obj_key] = { [redacted]: redacted };
		}
		
		// summary
		md += "### " + labels.summary + "\n\n";
		md += '- **' + labels.description + '** ' + item._desc.replace(/\s+/g, ' ') + "\n";
		md += '- **' + labels.date_time + '** ' + this.getNiceDateTimeText(item.epoch, true) + "\n";
		
		// user info
		if (item.admin || item.username || item.ips.length || item.useragent) {
			var username = item.admin || item.username;
			if (private_mode && username) username = config.ui.labels.redacted_parens;
			
			md += "\n### " + labels.client_info + "\n\n";
			md += '- **' + labels.user + '** ' + (username || not_available) + "\n";
			md += '- **' + labels.ip_addresses + '** ' + (item.ips.join(', ') || not_available) + "\n";
			md += '- **' + labels.user_agent + '** ' + (item.useragent || config.ui.labels.unknown) + "\n";
		}
		if (item.server || item.hostname) {
			md += "\n### " + labels.server_info + "\n\n";
			if (item.server_title) md += '- **' + labels.server_title + '** ' + item.server_title + "\n";
			md += '- **' + labels.server_id + '** ' + (item.server || not_available) + "\n";
			md += '- **' + labels.hostname + '** ' + (item.hostname ? app.formatHostname(item.hostname) : not_available) + "\n";
			// Terminal activity keeps the client IP separate from the server IP.
			var ip = item.terminal ? item.server_ip : item.ip;
			md += '- **' + labels.ip_address + '** ' + (ip || not_available) + "\n";
			if (item.server_socket) md += '- **' + labels.server_socket_id + '** `' + item.server_socket + "`\n";
		}
		
		// Show the original terminal identifiers and precise start time
		if (item.terminal && !private_mode) {
			md += "\n### " + labels.terminal_info + "\n\n";
			md += '- **' + labels.terminal_id + '** `' + item.terminal.id + "`\n";
			md += '- **' + labels.client_id + '** `' + item.terminal.client + "`\n";
			md += '- **' + labels.username + '** ' + item.terminal.username + "\n";
			md += '- **' + labels.started + '** ' + this.getNiceDateTimeText(item.terminal.started, true) + "\n";
		}
		
		// headers
		if (item.headers) {
			md += "\n### " + labels.request_headers + "\n\n";
			md += '```http' + "\n";
			for (var key in item.headers) {
				md += key + ": " + item.headers[key] + "\n";
			}
			md += '```' + "\n";
		}
		
		// details
		if (item.details) {
			md += "\n### " + labels.details + "\n\n" + item.details.trim() + "\n";
		}
		
		// the thing
		if (item[obj_key]) {
			md += "\n### " + substitute(labels.type_json, { type: item._type.label }) + "\n\n";
			md += '```json' + "\n";
			md += JSON.stringify( item[obj_key], null, "\t" ) + "\n";
			md += '```' + "\n";
		}
		else {
			var temp = deep_copy_object(item);
			delete temp.headers;
			delete temp.details;
			delete temp._type;
			delete temp._desc;
			
			md += "\n### " + labels.raw_json + "\n\n";
			md += '```json' + "\n";
			md += JSON.stringify( temp, null, "\t" ) + "\n";
			md += '```' + "\n";
		}
		
		// Activity records can contain remote socket data and older entries may
		// already contain HTML.  Render the whole report as text-safe Markdown.
		this.viewMarkdownAuto( title, md, null, true );
	}
	
	showInternalJobReport(idx) {
		// pop dialog with internal job report (markdown)
		var item = this.items[idx];
		var job = item.job;
		var labels = config.ui.pages.ActivityLog.report;
		
		var md = '';
		md += "### " + labels.summary + "\n\n";
		md += "- **" + labels.job_id + "** `" + job.id + "`\n";
		md += "- **" + labels.job_title + "** " + job.title + "\n";
		md += "- **" + labels.job_type + "** " + this.getNiceInternalJobType(job.type) + "\n";
		md += "- **" + labels.requested_by + "** " + this.getNiceUser(job.username, false) + "\n";
		
		md += "\n### " + labels.timing + "\n\n";
		md += "- **" + labels.started + "** " + this.getRelativeDateTime(job.started, true).replace(/\&nbsp;<\/i>/g, '</i>') + "\n";
		md += "- **" + labels.completed + "** " + this.getRelativeDateTime(job.completed, true).replace(/\&nbsp;<\/i>/g, '</i>') + "\n";
		md += "- **" + labels.elapsed + "** " + this.getNiceJobElapsedTime(job, false, true).replace(/\&nbsp;<\/i>/g, '</i>') + "\n";
		
		if (job.details) {
			md += "\n";
			md += job.details.trim() + "\n";
		}
		else if (!job.params && !job.stats) {
			md += "\n### " + labels.details + "\n\n";
			md += config.ui.labels.no_details + "\n";
		}
		
		if (job.params) {
			md += "\n### " + labels.job_parameters + "\n\n";
			md += '```json' + "\n";
			md += JSON.stringify( job.params, null, "\t" ) + "\n";
			md += '```' + "\n";
		}
		
		if (job.stats) {
			md += "\n### " + labels.job_stats + "\n\n";
			md += '```json' + "\n";
			md += JSON.stringify( job.stats, null, "\t" ) + "\n";
			md += '```' + "\n";
		}
		
		this.viewMarkdownAuto( config.ui.titles.internal_job_report, md );
	}
	
	onPageUpdate(pcmd, pdata) {
		// new activity added, refresh search results if we're at offset 0
		if ((pcmd == 'activity') && !this.args.offset) {
			app.cacheBust = hires_time_now();
			this.doSearch();
		}
	}
	
	onDeactivate() {
		// called when page is deactivated
		delete this.items;
		delete this.lastSearchResp;
		this.div.html( '' );
		return true;
	}
	
};
