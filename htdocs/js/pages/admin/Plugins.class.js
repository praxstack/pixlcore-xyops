// Admin Page -- Plugins Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Plugins = class Plugins extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'ep';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_plugins', 'edit_plugins', 'delete_plugins')) return true;
		
		if (!args) args = {};
		if (!args.sub && args.id) args.sub = 'edit';
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show plugin list
		app.setWindowTitle('plugin_list');
		app.setHeaderTitle('plugin_list');
		
		// this.loading();
		// app.api.post( 'app/get_plugins', copy_object(args), this.receive_plugins.bind(this) );
		
		// use plugins in app cache
		this.receive_plugins({
			code: 0,
			rows: app.plugins,
			list: { length: app.plugins.length }
		});
	}
	
	receive_plugins(resp) {
		// receive all plugins from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.plugins = resp.rows.map( function(item) {
			return {
				...item,
				source_sort: self.getNicePluginSourceText(item)
			};
		} );
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += '<div class="box_title_widget" style="overflow:visible; margin-left:0;">';
				html += '<i class="mdi mdi-magnify" onClick="$(this).next().focus()">&nbsp;</i>';
				html += this.getFormText({
					id: 'fe_pl_filter',
					value: '',
					'data-id': 't_plugins',
					onInput: '$P().applyTableFilter(this)'
				});
			html += '</div>';
			html += config.ui.titles.plugins;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .plugin_grid in responsive.css.
		var table_opts = {
			id: 't_plugins',
			class: 'data_grid plugin_grid',
			sort_by: 'title',
			sort_dir: 1,
			filter: ''
		};
		
		html += this.getSortableTable( this.plugins, table_opts, function(item) {
			var actions = [];
			if (item.marketplace && app.hasPrivilege('edit_plugins')) actions.push( `<button class="link" data-plugin="${item.id}" onClick="$P().view_mkt_plugin_from_list(this)"><b>${config.ui.links.view}</b></button>` );
			else if (app.hasPrivilege('edit_plugins')) actions.push( `<button class="link" data-plugin="${item.id}" onClick="$P().edit_plugin_from_list(this)"><b>${config.ui.links.edit}</b></button>` );
			
			if (item.marketplace && app.hasPrivilege('edit_plugins')) actions.push( `<button class="link danger" data-plugin="${item.id}" onClick="$P().delete_plugin_from_list(this)"><b>${config.ui.links.uninstall}</b></button>` );
			else if (app.hasPrivilege('delete_plugins')) actions.push( `<button class="link danger" data-plugin="${item.id}" onClick="$P().delete_plugin_from_list(this)"><b>${config.ui.links.delete}</b></button>` );
			
			var tds = [
				'<b>' + self.getNicePlugin(item, app.hasPrivilege('edit_plugins')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				self.getNicePluginType(item.type),
				self.getNicePluginSource(item),
				'<span title="' + self.getNiceDateTimeText(item.created) + '">' + self.getNiceDate(item.created) + '</span>',
				actions.join(' | ') || '&nbsp;'
			];
			
			if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getSortableTable
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_plugins', 'edit_plugins')) html += '<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>' + config.ui.buttons.import_file + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>' + config.ui.buttons.revision_history + '</span></div>';
			if (app.hasPrivilege('create_plugins')) html += '<div class="button default" id="btn_new" onClick="$P().edit_plugin(-1)"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>' + config.ui.buttons.new_plugin + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	view_mkt_plugin_from_list(elem) {
		// jump to marketplace detail page for plugin
		var id = $(elem).data('plugin');
		var plugin = find_object( this.plugins, { id } );
		Nav.go('#Marketplace?id=' + encodeURIComponent(plugin.marketplace.id));
	}
	
	clone_plugin_from_list(elem) {
		// clone plugin from sortable table
		var id = $(elem).data('plugin');
		var plugin = find_object( this.plugins, { id } );
		
		var clone = deep_copy_object(plugin);
		clone.title = substitute(config.ui.titles.copy_of, { title: clone.title });
		delete clone.id;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		delete clone.marketplace;
		delete clone.stock;
		
		this.clone = clone;
		Nav.go('Plugins?sub=new');
	}
	
	edit_plugin_from_list(elem) {
		// edit plugin from sortable table
		var id = $(elem).data('plugin');
		Nav.go( '#Plugins?sub=edit&id=' + id );
	}
	
	delete_plugin_from_list(elem) {
		// delete plugin from sortable table
		var id = $(elem).data('plugin');
		this.plugin = find_object( this.plugins, { id } );
		this.show_delete_plugin_dialog();
	}
	
	getNicePluginSource(plugin) {
		// marketplace, stock, or user
		if (plugin.marketplace) return '<span class="nowrap"><i class="mdi mdi-cart-variant"></i>' + config.ui.pages.Plugins.sources.marketplace + '</span>';
		else if (plugin.stock) return '<span class="nowrap"><i class="mdi mdi-rocket-launch-outline"></i>' + config.ui.pages.Plugins.sources.stock + '</span>';
		else return this.getNiceUser(plugin.username, app.isAdmin());
	}
	
	getNicePluginSourceText(plugin) {
		// marketplace, stock, or user as text (for table sort)
		if (plugin.marketplace) return '_marketplace';
		else if (plugin.stock) return '_stock';
		else return plugin.username;
	}
	
	toggle_plugin_enabled(elem, idx) {
		// toggle plugin checkbox, actually do the enable/disable here, update row
		var self = this;
		var item = this.plugins[idx];
		
		if (config.alt_to_toggle && !app.lastClick.altKey) {
			$(elem).prop('checked', !$(elem).is(':checked'));
			return app.showMessage('warning', 'alt_to_toggle', 8);
		}
		
		item.enabled = !!$(elem).is(':checked');
		
		app.api.post( 'app/update_plugin', item, function(resp) {
			if (!self.active) return; // sanity
			
			if (item.enabled) $(elem).closest('ul').removeClass('disabled');
			else $(elem).closest('ul').addClass('disabled');
		} );
	}
	
	edit_plugin(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Plugins?sub=edit&id=' + this.plugins[idx].id );
		else Nav.go( '#Plugins?sub=new' );
	}
	
	delete_plugin(idx) {
		// delete plugin from search results
		this.plugin = this.plugins[idx];
		this.show_delete_plugin_dialog();
	}
	
	go_history() {
		Nav.go( '#Plugins?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([
			'plugin_list',
			'plugin_revision_history'
		]);
		app.setWindowTitle( config.ui.titles.plugin_revision_history );
		
		this.goRevisionHistory({
			activityType: 'plugins',
			itemKey: 'plugin',
			editPageID: 'Plugins',
			itemMenu: {
				label: '<i class="icon mdi mdi-power-plug">&nbsp;</i>' + config.ui.labels.plugin_filter,
				options: [['', config.ui.menu_bits.any_plugin]].concat( app.plugins ),
				default_icon: 'power-plug-outline'
			}
		});
	}
	
	gosub_new(args) {
		// create new plugin
		var html = '';
		app.setWindowTitle('new_plugin');
		
		app.setHeaderNav([
			'plugin_list',
			'new_plugin'
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_plugin;
			html += '<div class="box_subtitle"><a href="#Plugins?sub=list">' + config.ui.links.back_to_plugin_list + '</a></div>';
		html += '</div>';
		html += '<div class="box_content">';
		
		if (this.clone) {
			this.plugin = this.clone;
			delete this.clone;
			app.showMessage('info', 'plugin_clone_draft', 8);
		}
		else {
			this.plugin = {
				"id": "",
				"title": "",
				"enabled": true,
				"type": "event",
				"command": "",
				"script": "",
				"groups": [],
				"format": "text",
				"params": [],
				"kill": "parent",
				"runner": false,
				"notes": ""
			};
		}
		this.params = this.plugin.params;
		
		html += this.get_plugin_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button phone_collapse" onClick="$P().cancel_plugin_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
			html += '<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			html += '<div class="button save" id="btn_save" onClick="$P().do_new_plugin()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.create_plugin + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ep_icon, #fe_ep_type, #fe_ep_format, #fe_ep_kill') );
		MultiSelect.init( this.div.find('select[multiple]') );
		// this.updateAddRemoveMe('#fe_ep_email');
		$('#fe_ep_title').focus();
		this.setPluginType();
		this.renderParamEditor();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_plugin_edit() {
		// cancel editing plugin and return to list
		$('.button.save').removeClass('primary');
		if (this.plugin.marketplace) Nav.go('#Marketplace?id=' + encodeURIComponent(this.plugin.marketplace.id));
		else Nav.go( '#Plugins?sub=list' );
	}
	
	do_new_plugin(force) {
		// create new plugin
		app.clearError();
		var plugin = this.get_plugin_form_json();
		if (!plugin) return; // error
		
		this.plugin = plugin;
		
		Dialog.showProgress( 1.0, 'create_plugin' );
		app.api.post( 'app/create_plugin', plugin, this.new_plugin_finish.bind(this) );
	}
	
	new_plugin_finish(resp) {
		// new plugin created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Plugins?sub=list');
		app.showMessage('success', 'plugin_created');
	}
	
	gosub_edit(args) {
		// edit plugin subpage
		this.loading();
		app.api.post( 'app/get_plugin', { id: args.id }, this.receive_plugin.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_plugin(resp) {
		// edit existing plugin
		var html = '';
		if (!this.active) return; // sanity
		
		if (this.args.rollback && this.rollbackData) {
			resp.plugin = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.plugin.revision }));
		}
		
		this.plugin = resp.plugin;
		if (!this.plugin.params) this.plugin.params = [];
		this.params = this.plugin.params;
		
		app.setWindowTitle( substitute(config.ui.titles.edit_plugin, { title: this.plugin.title }) );
		
		app.setHeaderNav([
			'plugin_list',
			{ icon: this.plugin.icon || 'power-plug-outline', title: encode_entities(this.plugin.title) }
		]);
		
		if (this.plugin.marketplace) {
			// render inline banner
			var desc = config.ui.intros.edit_marketplace_plugin_warning;
			html += `
				<div class="box">
					<div class="box_title">
						<span class="cat_yellow"><i class="mdi mdi-alert-rhombus">&nbsp;</i>${config.ui.titles.marketplace_plugin_warning}</span>
					</div>
					<div class="box_content table">
						<div class="markdown-body desc-body">${marked.parse(desc, config.ui.marked_config)}</div>
					</div>
				</div>
			`;
		}
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			if (this.plugin.type == 'event') {
				html += `<div class="button icon right secondary sm_hide" title="${encode_attrib_entities(config.ui.tooltips.job_history)}" onClick="$P().go_job_history()"><i class="mdi mdi-cloud-search-outline"></i></div>`;
				html += `<div class="button icon right secondary sm_hide" title="${encode_attrib_entities(config.ui.tooltips.show_dependants)}" onClick="$P().go_show_deps()"><i class="mdi mdi-graph-outline"></i></div>`;
			}
			if (this.plugin.marketplace) {
				html += config.ui.titles.edit_marketplace_plugin;
				html += '<div class="box_subtitle"><a href="#Marketplace?id=' + encodeURIComponent(this.plugin.marketplace.id) + '">' + config.ui.links.back_to_marketplace_page + '</a></div>';
			}
			else {
				html += config.ui.titles.edit_plugin_details;
				html += '<div class="box_subtitle"><a href="#Plugins?sub=list">' + config.ui.links.back_to_plugin_list + '</a></div>';
			}
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_plugin_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += '<div class="button cancel mobile_collapse" onClick="$P().cancel_plugin_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.close + '</span></div>';
			html += '<div class="button danger mobile_collapse" onClick="$P().show_delete_plugin_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>' + config.ui.buttons.delete + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().do_clone()"><i class="mdi mdi-content-copy">&nbsp;</i><span>' + config.ui.buttons.clone + '</span></div>';
			html += '<div class="button secondary mobile_collapse" onClick="$P().do_test()"><i class="mdi mdi-test-tube">&nbsp;</i><span>' + config.ui.buttons.test + '</span></div>';
			if (this.plugin.type == 'event') {
				html += '<div class="button danger mobile_collapse mobile_hide" onClick="$P().do_push_defaults()"><i class="mdi mdi-arrow-right-circle-outline">&nbsp;</i><span>' + config.ui.buttons.plugin_defaults + '</span></div>';
			}
			html += '<div class="button secondary mobile_collapse mobile_hide" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>' + config.ui.buttons.export + '</span></div>';
			html += '<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_plugin()"><i class="mdi mdi-floppy">&nbsp;</i><span>' + config.ui.buttons.save_changes + '</span></div>';
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		SingleSelect.init( this.div.find('#fe_ep_icon, #fe_ep_type, #fe_ep_format, #fe_ep_kill') );
		MultiSelect.init( this.div.find('select[multiple]') );
		// this.updateAddRemoveMe('#fe_ep_email');
		this.setPluginType();
		this.renderParamEditor();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('plugin');
		
		if (this.plugin.marketplace) {
			this.div.find('#d_ep_uid, #d_ep_gid').hide();
		}
		
		this.div.find('#fe_ep_type').next().attr('disabled', 'disabled').addClass('disabled');
		
		if (this.args.delete) this.show_delete_plugin_dialog();
		else if (this.args.test) this.do_test();
	}
	
	do_push_defaults() {
		// show dialog to select which defaults to push
		var self = this;
		var btn = ['arrow-right-circle', config.ui.buttons.push_plugin_defaults];
		app.clearError();
		
		if (this.div.find('.button.save').hasClass('primary')) return app.doError('plugin_defaults_requires_saved_changes');
		
		// basic validation
		var plugin = this.get_plugin_form_json();
		if (!plugin) return; // error
		if (!plugin.params || !plugin.params.length) return app.doError('plugin_defaults_no_params');
		
		// only some param types have default values -- grab only those
		var params = plugin.params.filter( param => !!('value' in param) );
		if (!params.length) return app.doError('plugin_defaults_no_values');
		
		// find deps
		var deps = this.get_plugin_dependants();
		if (!deps || !deps.events.length) return app.doError('plugin_defaults_no_dependants');
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.push_plugin_defaults}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// params
		html += this.getFormRow({
			id: 'd_pd_params',
			content: this.getFormMenuMulti({
				id: 'fe_pd_params',
				options: params.map( function(param) {
					var elem_icon = param.locked ? 'lock-outline' : config.ui.control_type_icons[param.type];
					return { id: param.id, title: param.title, icon: elem_icon };
				} ),
				values: [],
				'data-hold': 1,
				'data-select-all': 1
			})
		});
		
		// events
		html += this.getFormRow({
			id: 'd_pd_events',
			content: this.getFormMenuMulti({
				id: 'fe_pd_events',
				options: this.getCategorizedEvents( app.events.filter( event => deps.events.includes(event.id) ) ),
				values: [],
				'data-hold': 1,
				'data-select-all': 1
			})
		});
		
		html += '</div>';
		Dialog.confirmDanger( 'push_plugin_defaults', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var param_ids = $('#fe_pd_params').val();
			if (!param_ids || !param_ids.length) return app.badField('#fe_pd_params');
			
			var event_ids = $('#fe_pd_events').val();
			if (!event_ids || !event_ids.length) return app.badField('#fe_pd_events');
			
			// make sure selected events aren't being edited
			var lines = [];
			for (var ws_id in app.socketNav) {
				var socket = app.socketNav[ws_id];
				var loc = socket.loc || {};
				if (((loc.id == 'Events') || (loc.id == 'Workflows')) && loc.query && (loc.query.sub == 'edit') && loc.query.id && event_ids.includes(loc.query.id)) {
					var user = find_object( app.users, { username: socket.username } ) || { full_name: socket.username };
					var event = find_object( app.events, { id: loc.query.id } ) || { title: loc.query.id };
					var key = (event.type == 'workflow') ? 'plugin_defaults_workflow_editing' : 'plugin_defaults_event_editing';
					lines.push('- ' + substitute(config.ui.messages[key], {
						user: encode_entities(user.full_name),
						title: encode_entities(event.title)
					}));
				}
			}
			if (lines.length) {
				var md = substitute(config.ui.messages.plugin_defaults_blocked, { editors: lines.join("\n") });
				return self.viewMarkdownAuto(config.ui.titles.editing_in_progress, md);
			}
			
			// good to go
			Dialog.hide();
			Dialog.showProgress( 0, 'push_plugin_defaults' );
			
			// create hash of param values to quickly apply
			var param_map = {};
			param_ids.forEach( function(param_id) {
				var param = find_object( params, { id: param_id } );
				
				if (param.type == 'select') {
					param_map[ param.id ] = param.value.replace(/\,.*$/, '').replace(/^.+\[([\w\-\.]+)\]\s*$/, '$1');
				}
				else {
					// here we can assume param will have a value (valueless ones were filtered out above)
					param_map[ param.id ] = (param.value && (typeof(param.value) == 'object')) ? deep_copy_object(param.value) : param.value;
				}
			} ); // foreach param
			
			// keep track of progress across multiple api calls
			var num_events = event_ids.length;
			var event_idx = 0;
			
			var finish = function() {
				// all done with queue
				Dialog.hideProgress();
				app.showMessage('success', 'plugin_defaults_pushed');
			}; // finish
			
			var push_next_update = function() {
				// send one update and recurse for next
				var event_id = event_ids.shift();
				if (!event_id) return finish();
				
				var event = find_object( app.events, { id: event_id } );
				if (!event) return push_next_update(); // sanity
				
				var req = {
					id: event.id,
					revision: event.revision,
				};
				
				if (event.plugin == plugin.id) {
					// standard event
					if (!event.params) event.params = {}; // sanity
					merge_hash_into( event.params, param_map );
					req.params = event.params;
				}
				else if ((event.type == 'workflow') && event.workflow && event.workflow.nodes) {
					// workflow
					event.workflow.nodes.filter( node => node.type == 'job' ).forEach( function(node) {
						if (!node.data || !node.data.params) return; // sanity
						merge_hash_into( node.data.params, param_map );
					} );
					req.workflow = event.workflow;
				}
				
				// send update_event api call
				app.api.post( 'app/update_event', req, function(resp) {
					event_idx++;
					Dialog.showProgress( event_idx / num_events );
					
					// sanity sleep
					setTimeout( push_next_update, 50 );
				} );
				
			}; // push_next_update
			
			push_next_update();
		}); // Dialog.confirm
		
		MultiSelect.init( $('#fe_pd_params, #fe_pd_events') );
		Dialog.autoResize();
	}
	
	go_job_history() {
		// jump over to job history for plugin
		Nav.go( 'Search?plugin=' + this.plugin.id );
	}
	
	go_show_deps() {
		// show dialog with deps
		var deps = this.get_plugin_dependants();
		if (!deps) return app.doError('plugin_no_dependants');
		
		var md = substitute(config.ui.messages.plugin_dependants, { dependants: this.get_plugin_deps_markdown(deps) });
		this.viewMarkdownAuto(config.ui.titles.plugin_dependants, md);
	}
	
	do_test() {
		// test plugin
		if (this.div.find('.button.save').hasClass('primary')) return app.doError('test_requires_saved_changes');
		
		app.clearError();
		var plugin = this.get_plugin_form_json();
		if (!plugin) return; // error
		
		switch (plugin.type) {
			case 'event': this.do_test_event_plugin(plugin); break;
			case 'action': this.do_test_action_plugin(plugin); break;
			case 'monitor': this.do_test_monitor_plugin(plugin); break;
			case 'scheduler': this.do_test_trigger_plugin(plugin); break;
		}
	}
	
	do_test_event_plugin(plugin) {
		// test event plugin
		var self = this;
		var btn = ['open-in-new', config.ui.buttons.test_plugin];
		
		// privilege check
		if (!app.requirePrivilege('create_events')) return;
		if (!app.requirePrivilege('run_jobs')) return;
		
		if (!app.categories.length) return app.doError('test_no_categories');
		var cat_def = find_object( app.categories, { id: 'general' } ) || app.categories[0];
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.test_event_plugin}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// target
		html += this.getFormRow({
			id: 'd_epd_target',
			content: this.getFormMenuSingle({
				id: 'fe_epd_target',
				options: [].concat(
					this.buildOptGroup(app.groups, config.ui.menu_bits.wf_targets_groups, 'server-network'),
					this.buildServerOptGroup(config.ui.menu_bits.wf_targets_servers, 'router-network')
				),
				value: app.getPref('tep_target') || ''
			})
		});
		
		// custom input json
		html += this.getFormRow({
			id: 'd_epd_input',
			content: this.getFormTextarea({
				id: 'fe_epd_input',
				rows: 1,
				value: JSON.stringify({ data: {}, files: [] }, null, "\t"),
				style: 'display:none'
			}) + `<div class="button small secondary" onClick="$P().edit_test_input()"><i class="mdi mdi-text-box-edit-outline">&nbsp;</i>${config.ui.buttons.wfd_edit_json}</div>`
		});
		
		// user files
		html += this.getFormRow({
			id: 'd_epd_files',
			content: this.getDialogFileUploader()
		});
		
		// plugin params
		html += this.getFormRow({
			id: plugin.params.length ? 'd_epd_params' : undefined,
			content: '<div id="d_epd_param_editor" class="plugin_param_editor_cont">' + this.getPluginParamEditor( plugin.id, {} ) + '</div>'
		});
		
		html += '</div>';
		Dialog.confirm( 'test_event_plugin', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var target = $('#fe_epd_target').val();
			if (!target) return app.badField('#fe_epd_target');
			app.setPref('tep_target', target);
			
			var params = self.getPluginParamValues( plugin.id );
			if (!params) return; // invalid
			
			var event = {
				enabled: true,
				title: config.ui.titles.test_event,
				icon: 'test-tube',
				category: cat_def.id,
				targets: [ target ],
				algo: 'random',
				plugin: plugin.id,
				params: params,
				triggers: [
					{ type: "manual", enabled: true }
				],
				actions: [
					{ type: "delete", enabled: true, condition: "complete" }
				],
				limits: [],
				fields: [],
				tags: [],
				notes: config.ui.labels.test_event_notes
			};
			
			var job = deep_copy_object(event);
			job.test = true;
			job.test_actions = false;
			job.test_limits = false;
			job.label = config.ui.labels.test_job;
			
			// parse custom input json
			var raw_json = $('#fe_epd_input').val();
			if (raw_json) try {
				job.input = JSON.parse( raw_json );
			}
			catch (err) {
				return app.badField('#fe_epd_input', null, { error: encode_entities(err.message) });
			}
			
			// add files if user uploaded
			if (self.dialogFiles && self.dialogFiles.length) {
				if (!job.input) job.input = {};
				if (!job.input.files) job.input.files = [];
				job.input.files = job.input.files.concat( self.dialogFiles );
				delete self.dialogFiles;
			}
			
			// pre-open new window/tab for job details
			var win = window.open('', '_blank');
			
			app.api.post( 'app/create_event', event, function(resp) {
				// now run the job
				if (!self.active) return; // sanity
				job.id = resp.event.id;
				
				app.api.post( 'app/run_event', job, function(resp) {
					// Dialog.hideProgress();
					if (!self.active) return; // sanity
					
					// jump immediately to live details page in new window
					win.location.href = '#Job?id=' + resp.id;
				}, 
				function(err) {
					// capture error so we can close the window we just opened
					win.close();
					app.doError('api_error', { err: { description: encode_entities(err.description) } });
				}); // run_event error
			},
			function(err) {
				win.close();
				app.doError('api_error', { err: { description: encode_entities(err.description) } });
			} ); // create_event error
			
			Dialog.hide();
		}); // Dialog.confirm
		
		Dialog.onDragDrop = function(files) {
			// files dropped on dialog
			ZeroUpload.upload( files, {}, app.csrf_token ? { csrf_token: app.csrf_token } : {} );
		};
		
		Dialog.onHide = function() {
			// cleanup
			// FUTURE: If self.dialogFiles still exists here, delete in background (user canceled job)
			delete self.dialogFiles;
		};
		
		SingleSelect.init( $('#fe_epd_target') );
		Dialog.autoResize();
	}
	
	edit_test_input() {
		// popup json editor for test dialog
		this.editCodeAuto({
			title: config.ui.titles.edit_raw_input_data, 
			code: $('#fe_epd_input').val(), 
			format: 'json',
			callback: function(new_value) {
				$('#fe_epd_input').val( new_value );
			}
		});
	}
	
	do_test_action_plugin(plugin) {
		// test action plugin
		var self = this;
		var btn = ['open-in-new', config.ui.buttons.test_plugin];
		
		// privilege check
		if (!app.requirePrivilege('create_events')) return;
		if (!app.requirePrivilege('run_jobs')) return;
		
		if (!app.categories.length) return app.doError('test_no_categories');
		var cat_def = find_object( app.categories, { id: 'general' } ) || app.categories[0];
		
		if (!app.groups.length) return app.doError('test_no_groups');
		var grp_def = find_object( app.groups, { id: 'main' } ) || app.groups[0];
		
		if (!find_object( app.plugins, { id: 'testplug' } )) return app.doError('test_no_plugin');
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.test_action_plugin}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// result
		html += this.getFormRow({
			id: 'd_epd_result',
			content: this.getFormMenuSingle({
				id: 'fe_epd_result',
				value: app.getPref('tap_result') || ''
			})
		});
		
		// plugin params
		html += this.getFormRow({
			id: plugin.params.length ? 'd_epd_params' : undefined,
			content: '<div id="d_epd_param_editor" class="plugin_param_editor_cont">' + this.getPluginParamEditor( plugin.id, {} ) + '</div>'
		});
		
		html += '</div>';
		Dialog.confirm( 'test_action_plugin', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var result = $('#fe_epd_result').val();
			if (!result) return app.badField('#fe_epd_result');
			app.setPref('tap_result', result);
			
			var params = self.getPluginParamValues( plugin.id );
			if (!params) return; // invalid
			
			var event = {
				enabled: true,
				title: config.ui.titles.test_event,
				icon: 'test-tube',
				category: cat_def.id,
				targets: [ grp_def.id ],
				algo: 'random',
				plugin: 'testplug',
				params: { 
					duration: 1,
					action: ucfirst(result)
				},
				triggers: [
					{ type: "manual", enabled: true }
				],
				actions: [
					{ type: 'plugin', enabled: true, condition: "complete", plugin_id: plugin.id, params },
					{ type: "delete", enabled: true, condition: "complete" }
				],
				limits: [],
				fields: [],
				tags: [],
				notes: config.ui.labels.test_event_notes
			};
			
			var job = deep_copy_object(event);
			job.test = true;
			job.test_actions = false;
			job.test_limits = false;
			job.label = config.ui.labels.test_job;
			
			// pre-open new window/tab for job details
			var win = window.open('', '_blank');
			
			app.api.post( 'app/create_event', event, function(resp) {
				// now run the job
				if (!self.active) return; // sanity
				job.id = resp.event.id;
				
				app.api.post( 'app/run_event', job, function(resp) {
					// Dialog.hideProgress();
					if (!self.active) return; // sanity
					
					// jump immediately to live details page in new window
					win.location.href = '#Job?id=' + resp.id + '&action=1';
				}, 
				function(err) {
					// capture error so we can close the window we just opened
					win.close();
					app.doError('api_error', { err: { description: encode_entities(err.description) } });
				}); // run_event error
			},
			function(err) {
				win.close();
				app.doError('api_error', { err: { description: encode_entities(err.description) } });
			} ); // create_event error
			
			Dialog.hide();
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_epd_result') );
		Dialog.autoResize();
	}
	
	do_test_monitor_plugin(plugin) {
		// test monitor plugin
		var self = this;
		var html = '';
		
		var servers = this.getCategorizedServers(true);
		if (!servers.length) return app.doError('sde_no_servers');
		
		html += `<div class="dialog_intro">${config.ui.intros.test_monitor_plugin}</div>`;
		html += '<div class="dialog_box_content maximize">';
		
		// server picker
		html += this.getFormRow({
			id: 'd_epd_server',
			content: this.getFormMenuSingle({
				id: 'fe_epd_server',
				options: servers,
				value: app.getPref('tmp_server') || '',
				default_icon: 'router-network'
			})
		});
		
		// json tree viewer
		html += this.getFormRow({
			id: 'd_epd_tree_viewer',
			label: substitute(config.ui.pages.Plugins.d_epd_tree_viewer.label, { title: encode_entities(plugin.title) }),
			content: '<div id="d_ex_tree"><div class="ex_tree_inner tree_static"><div class="loading_container"><div class="loading"></div></div></div></div>'
		});
		
		html += '</div>'; // dialog_box_content
		
		var buttons_html = "";
		buttons_html += `<div id="btn_epd_retry" class="button"><i class="mdi mdi-refresh">&nbsp;</i>${config.ui.buttons.retry}</div>`;
		buttons_html += `<div class="button primary" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i>${config.ui.buttons.close}</div>`;
		
		Dialog.showSimpleDialog('test_monitor_plugin', html, buttons_html);
		
		SingleSelect.init('#fe_epd_server');
		
		$('#fe_epd_server').on('change', function() {
			var server_id = $(this).val();
			if (!server_id) return; // sanity
			app.setPref('tmp_server', server_id);
			
			$('#d_ex_tree > .ex_tree_inner').html('<div class="loading_container"><div class="loading"></div></div>');
			
			// now run the test
			app.api.post( 'app/test_monitor_plugin', { id: plugin.id, server: server_id }, function(resp) {
				// result may be plain text, or an object tree
				if (resp.result && (typeof(resp.result) == 'object')) {
					$('#d_ex_tree > .ex_tree_inner').html( self.getDataTree(resp.result) );
				}
				else {
					$('#d_ex_tree > .ex_tree_inner').html( 
						'<pre class="ex_tree_pre">' + (resp.result ? encode_entities(resp.result) : config.ui.pages.Plugins.test_output.no_output) + '</pre>' 
					);
				}
				
				if (resp.stderr) {
					$('#d_ex_tree > .ex_tree_inner').append(
						'<pre class="ex_tree_pre"><b>' + config.ui.pages.Plugins.test_output.stderr + '</b>' + "\n\n" + encode_entities(resp.stderr) + '</pre>' 
					);
				}
			} ); // api.get
		}); // on change
		
		$('#btn_epd_retry').on('click', function() {
			// retry the op
			$('#fe_epd_server').trigger('change');
		});
		
		// trigger change to load first server
		$('#fe_epd_server').trigger('change');
	}
	
	do_test_trigger_plugin(plugin) {
		// test trigger plugin
		var self = this;
		var html = '';
		var btn = ['open-in-new', config.ui.buttons.test_plugin];
		
		html += `<div class="dialog_intro">${config.ui.intros.test_trigger_plugin}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// Include the user's timezone alongside the server default.
		var ropts = Intl.DateTimeFormat().resolvedOptions();
		var user_tz = app.user.timezone || ropts.timeZone;
		
		// timezone
		var zones = [
			{ id: '', title: substitute(config.ui.menu_bits.server_default_timezone, { timezone: app.config.tz }) },
			{ id: user_tz, title: substitute(config.ui.menu_bits.my_timezone, { timezone: user_tz }) }
		].concat(app.config.intl.timezones);
		
		html += this.getFormRow({
			id: 'd_epd_tz',
			content: this.getFormMenuSingle({
				id: 'fe_epd_tz',
				options: zones,
				value: ''
			})
		});
		
		// plugin params
		html += this.getFormRow({
			id: plugin.params.length ? 'd_epd_params' : undefined,
			content: '<div id="d_epd_param_editor" class="plugin_param_editor_cont">' + this.getPluginParamEditor( plugin.id, {} ) + '</div>'
		});
		
		html += '</div>';
		Dialog.confirm( 'test_trigger_plugin', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var timezone = $('#fe_epd_tz').val() || app.config.tz;
			
			var params = self.getPluginParamValues( plugin.id );
			if (!params) return; // invalid
			
			CodeEditor.showProgress( 1.0, 'test_trigger_plugin' );
			
			app.api.post( 'app/test_scheduler_plugin', { id: plugin.id, timezone, params }, function(resp) {
				// resp: { code, description? data?, stdout?, stderr?, child_cmd? }
				CodeEditor.hideProgress();
				
				// show results as markdown in secondary dialog
				var output = config.ui.pages.Plugins.test_output;
				var title = '';
				var md = substitute(output.summary, {
					id: plugin.id,
					title: self.getNicePlugin(plugin.id, false),
					date: self.getNiceDateTime(app.epoch).replace(/\&nbsp\;/g, '')
				});
				
				if (resp.err) {
					title = `<span class="danger"><i class="mdi mdi-alert-decagram">&nbsp;</i>${config.ui.titles.plugin_test_failed}</span>`;
					md += "\n### " + output.error + "\n\n" + encode_entities(resp.description) + "\n";
				}
				else {
					title = `<span style="color:var(--green)"><i class="mdi mdi-check-circle-outline">&nbsp;</i>${config.ui.titles.plugin_test_successful}</span>`;
					md += "\n### " + output.launch_result + "\n\n";
					if (resp.data && resp.data.items && resp.data.items[0] && ((resp.data.items[0] === true) || resp.data.items[0].launch)) {
						md += `- <i class="mdi mdi-check-circle-outline"></i>${output.launched}\n`;
					}
					else {
						md += `- <i class="mdi mdi-cancel"></i>${output.not_launched}\n`;
					}
				}
				
				if (resp.data) {
					md += "\n### " + output.json + "\n\n```\n" + JSON.stringify(resp.data, null, "\t") + "\n```\n";
				}
				else if (resp.stdout) {
					md += "\n### " + output.plugin_stdout + "\n\n```\n" + encode_entities(resp.stdout) + "\n```\n";
				}
				
				if (resp.stderr) {
					md += "\n### " + output.plugin_stderr + "\n\n```\n" + encode_entities(resp.stderr) + "\n```\n";
				}
				
				self.viewMarkdownAuto(title, md);
			}); // api.post
		}); // Dialog.confirm
		
		SingleSelect.init( $('#fe_epd_tz') );
		Dialog.autoResize();
	}
	
	do_clone() {
		// make copy of plugin and jump over to new
		app.clearError();
		var plugin = this.get_plugin_form_json();
		if (!plugin) return; // error
		
		var clone = deep_copy_object(plugin);
		clone.title = substitute(config.ui.titles.copy_of, { title: clone.title });
		delete clone.id;
		delete clone.created;
		delete clone.modified;
		delete clone.revision;
		delete clone.username;
		delete clone.marketplace;
		delete clone.stock;
		
		this.clone = clone;
		$('.button.save').removeClass('primary');
		Nav.go('Plugins?sub=new');
	}
	
	do_export() {
		// show export dialog
		app.clearError();
		var plugin = this.get_plugin_form_json();
		if (!plugin) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.plugin.name,
			dataType: 'plugin',
			api: this.args.id ? 'update_plugin' : 'create_plugin',
			data: plugin
		});
	}
	
	go_edit_history() {
		Nav.go( '#Plugins?sub=history&id=' + this.plugin.id );
	}
	
	do_save_plugin() {
		// save changes to plugin
		var self = this;
		
		app.clearError();
		var plugin = this.get_plugin_form_json();
		if (!plugin) return; // error
		
		this.plugin = plugin;
		
		var deps = this.get_plugin_dependants();
		if (!deps) {
			// no deps, so no confirmation required
			Dialog.showProgress( 1.0, 'save_plugin' );
			app.api.post( 'app/update_plugin', plugin, this.save_plugin_finish.bind(this) );
			return;
		}
		
		// show confirmation to user with dep summary
		var title = config.ui.titles.plugin_save_dependants;
		var html = '';
		var md = substitute(config.ui.messages.plugin_save_dependants, { dependants: this.get_plugin_deps_markdown(deps) });
		
		html += '<div class="code_viewer scroll_shadows">';
		html += '<div class="markdown-body">';
		
		html += marked.parse(md, config.ui.marked_config);
		
		html += '</div>'; // markdown-body
		html += '</div>'; // code_viewer
		
		var buttons_html = "";
		buttons_html += '<div class="button mobile_collapse" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
		buttons_html += '<div class="button delete" onClick="Dialog.confirm_click(true)"><i class="mdi mdi-floppy">&nbsp;</i>' + config.ui.buttons.confirm_save + '</div>';
		
		Dialog.showSimpleDialog('<span class="danger">' + title + '</span>', html, buttons_html);
		
		// special mode for key capture
		Dialog.active = 'editor';
		Dialog.confirm_callback = function(result) { 
			if (!result) return;
			Dialog.showProgress( 1.0, 'save_plugin' );
			app.api.post( 'app/update_plugin', plugin, self.save_plugin_finish.bind(self) );
		};
		
		self.highlightCodeBlocks('#dialog .markdown-body');
	}
	
	save_plugin_finish(resp) {
		// new plugin saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Plugins?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'plugin_saved');
	}
	
	show_delete_plugin_dialog() {
		// show dialog confirming plugin delete action
		var self = this;
		var deps = this.get_plugin_dependants();
		var args = {
			type: config.ui.pages.Plugins.type_names[this.plugin.type] || encode_entities(this.plugin.type),
			title: encode_entities(this.plugin.title)
		};
		if (!deps) {
			// no changes, show simple prompt
			var message = substitute(config.ui.messages.plugin_delete_confirm, args);
			Dialog.confirmDanger( 'delete_plugin', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
				if (result) {
					Dialog.showProgress( 1.0, 'delete_plugin' );
					app.api.post( 'app/delete_plugin', self.plugin, self.delete_plugin_finish.bind(self) );
				}
			} );
			return;
		}
		
		// show user a summary of plugin's dependants
		var title = config.ui.titles.delete_plugin;
		var html = '';
		args.dependants = this.get_plugin_deps_markdown(deps);
		var md = substitute(config.ui.messages.plugin_delete_dependants, args);
		
		html += '<div class="code_viewer scroll_shadows">';
		html += '<div class="markdown-body">';
		
		html += marked.parse(md, config.ui.marked_config);
		
		html += '</div>'; // markdown-body
		html += '</div>'; // code_viewer
		
		var buttons_html = "";
		buttons_html += '<div class="button mobile_collapse" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>' + config.ui.buttons.cancel + '</span></div>';
		buttons_html += '<div class="button delete" onClick="Dialog.confirm_click(true)"><i class="mdi mdi-trash-can">&nbsp;</i>' + config.ui.buttons.confirm_delete + '</div>';
		
		Dialog.showSimpleDialog('<span class="danger">' + title + '</span>', html, buttons_html);
		
		// special mode for key capture
		Dialog.active = 'editor';
		Dialog.confirm_callback = function(result) { 
			if (!result) return;
			Dialog.showProgress( 1.0, 'delete_plugin' );
			app.api.post( 'app/delete_plugin', self.plugin, self.delete_plugin_finish.bind(self) );
		};
		
		self.highlightCodeBlocks('#dialog .markdown-body');
	}
	
	delete_plugin_finish(resp) {
		// finished deleting plugin
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Plugins?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.plugin_deleted, {
			type: config.ui.pages.Plugins.type_names[this.plugin.type] || encode_entities(this.plugin.type),
			title: encode_entities(this.plugin.title)
		}));
	}
	
	get_plugin_edit_html() {
		// get html for editing an plugin (or creating a new one)
		var html = '';
		var plugin = this.plugin;
		
		if (plugin.id) {
			// plugin id
			html += this.getFormRow({
				id: 'd_ep_id',
				content: this.getFormText({
					id: 'fe_ep_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: plugin.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_ep_title',
			content: this.getFormText({
				id: 'fe_ep_title',
				spellcheck: 'false',
				value: plugin.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_ep_enabled',
			content: this.getFormCheckbox({
				id: 'fe_ep_enabled',
				checked: plugin.enabled
			})
		});
		
		// type
		html += this.getFormRow({
			id: 'd_ep_type',
			content: this.getFormMenuSingle({
				id: 'fe_ep_type',
				onChange: '$P().setPluginType()',
				value: plugin.type || '',
				// 'data-shrinkwrap': 1
			}),
			caption: '<span id="s_ep_plugin_type_desc"></span>'
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_ep_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ep_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: plugin.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// command
		html += this.getFormRow({
			id: 'd_ep_command',
			content: this.getFormText({
				id: 'fe_ep_command',
				class: 'monospace',
				spellcheck: 'false',
				value: plugin.command || ''
			})
		});
		
		// script
		html += this.getFormRow({
			id: 'd_ep_script',
			content: this.getFormTextarea({
				id: 'fe_ep_script',
				rows: 1,
				value: plugin.script || '',
				style: 'display:none'
			}) + '<div class="button small secondary" onClick="$P().editScript()"><i class="mdi mdi-text-box-edit-outline">&nbsp;</i>' + config.ui.buttons.edit_script + '</div>'
		});
		
		// params (non-monitor only)
		html += this.getFormRow({
			id: 'd_ep_params',
			content: '<div id="d_params_table"></div>'
		});
		
		// groups (monitor type only)
		html += this.getFormRow({
			id: 'd_ep_groups',
			content: this.getFormMenuMulti({
				id: 'fe_ep_groups',
				options: app.groups,
				values: plugin.groups || [],
				default_icon: 'server-network',
				'data-hold': 1
				// 'data-shrinkwrap': 1
			})
		});
		
		// format (monitor type only)
		html += this.getFormRow({
			id: 'd_ep_format',
			content: this.getFormMenuSingle({
				id: 'fe_ep_format',
				value: plugin.format || ''
			})
		});
		
		// quick
		html += this.getFormRow({
			id: 'd_ep_quick',
			content: this.getFormCheckbox({
				id: 'fe_ep_quick',
				checked: !!plugin.quick
			})
		});
		
		// UID
		html += this.getFormRow({
			id: 'd_ep_uid',
			content: this.getFormText({
				id: 'fe_ep_uid',
				class: 'monospace',
				spellcheck: 'false',
				value: plugin.uid || ''
			})
		});
		
		// GID
		html += this.getFormRow({
			id: 'd_ep_gid',
			content: this.getFormText({
				id: 'fe_ep_gid',
				class: 'monospace',
				spellcheck: 'false',
				value: plugin.gid || ''
			})
		});
		
		// kill policy
		html += this.getFormRow({
			id: 'd_ep_kill',
			content: this.getFormMenuSingle({
				id: 'fe_ep_kill',
				value: plugin.kill,
				// 'data-shrinkwrap': 1
			})
		});
		
		// sudo
		html += this.getFormRow({
			id: 'd_ep_sudo',
			content: this.getFormCheckbox({
				id: 'fe_ep_sudo',
				checked: !!plugin.sudo
			})
		});
		
		// runner
		html += this.getFormRow({
			id: 'd_ep_runner',
			content: this.getFormCheckbox({
				id: 'fe_ep_runner',
				checked: !!plugin.runner
			})
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_ep_notes',
			content: this.getFormTextarea({
				id: 'fe_ep_notes',
				rows: 5,
				value: plugin.notes
			})
		});
		
		return html;
	}
	
	editScript() {
		// popup code editor
		var self = this;
		var mode = app.getCodemirrorModeFromBinary( $('#fe_ep_command').val() );
		
		this.editCodeAuto({
			title: config.ui.titles.edit_plugin_script, 
			code: $('#fe_ep_script').val().trim(), 
			format: mode,
			editor_config: {
				lineNumbers: true
			},
			callback: function(new_value) {
				$('#fe_ep_script').val( new_value );
				self.triggerEditChange();
			}
		});
	}
	
	setPluginType() {
		// swap out the plugin type dynamic caption
		var plugin_type = this.pluginType = $('#fe_ep_type').val();
		var md = config.ui.plugin_type_descriptions[ plugin_type ];
		this.div.find('#s_ep_plugin_type_desc').html( inline_marked(md) );
		
		// hide/show sections based on new type
		switch (plugin_type) {
			case 'monitor':
				this.div.find('#d_ep_params').hide();
				this.div.find('#d_ep_groups').show();
				this.div.find('#d_ep_format').show();
				this.div.find('#d_ep_quick').show();
			break;
			
			default:
				this.div.find('#d_ep_params').show();
				this.div.find('#d_ep_groups').hide();
				this.div.find('#d_ep_format').hide();
				this.div.find('#d_ep_quick').hide();
			break;
		} // switch plugin_type
		
		// only show kill checkbox for event type
		$('#d_ep_kill').toggle( plugin_type == 'event' );
		$('#d_ep_sudo').toggle( plugin_type == 'event' );
		$('#d_ep_runner').toggle( plugin_type == 'event' );
	}
	
	get_plugin_form_json() {
		// get api key elements from form, used for new or edit
		var plugin = this.plugin;
		
		plugin.title = $('#fe_ep_title').val().trim();
		plugin.enabled = $('#fe_ep_enabled').is(':checked') ? true : false;
		plugin.type = $('#fe_ep_type').val();
		plugin.icon = $('#fe_ep_icon').val();
		plugin.command = $('#fe_ep_command').val().trim();
		plugin.script = $('#fe_ep_script').val().trim();
		plugin.uid = $('#fe_ep_uid').val();
		plugin.gid = $('#fe_ep_gid').val();
		plugin.notes = $('#fe_ep_notes').val();
		
		if (plugin.type == 'event') {
			plugin.kill = $('#fe_ep_kill').val();
			plugin.sudo = $('#fe_ep_sudo').is(':checked');
			plugin.runner = $('#fe_ep_runner').is(':checked');
		}
		else {
			delete plugin.kill;
			delete plugin.sudo;
			delete plugin.runner;
		}
		
		if (!plugin.title.length) {
			return app.badField('#fe_ep_title');
		}
		if (!plugin.command.length) {
			return app.badField('#fe_ep_command');
		}
		
		switch (plugin.type) {
			case 'monitor':
				this.params = plugin.params = [];
				plugin.groups = $('#fe_ep_groups').val();
				plugin.format = $('#fe_ep_format').val();
				plugin.quick = $('#fe_ep_quick').is(':checked');
			break;
			
			default:
				plugin.groups = [];
				plugin.format = '';
				delete plugin.quick;
			break;
		} // switch plugin_type
		
		return plugin;
	}
	
	onDataUpdate(key, data) {
		// refresh list if plugins were updated
		if ((key == 'plugins') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		delete this.plugins;
		delete this.plugin;
		delete this.params;
		delete this.pluginType;
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
