// Admin Page -- Notification Channels Config

// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

Page.Channels = class Channels extends Page.PageUtils {
	
	onInit() {
		// called once at page load
		this.default_sub = 'list';
		this.dom_prefix = 'ech';
	}
	
	onActivate(args) {
		// page activation
		if (!this.requireLogin(args)) return true;
		if (!this.requireAnyPrivilege('create_channels', 'edit_channels', 'delete_channels')) return true;
		
		if (!args) args = {};
		if (!args.sub) args.sub = this.default_sub;
		this.args = args;
		
		app.showSidebar(true);
		
		this.loading();
		this['gosub_'+args.sub](args);
		
		return true;
	}
	
	gosub_list(args) {
		// show channel list
		app.setWindowTitle('notification_channels');
		app.setHeaderTitle('notification_channels');
		
		// this.loading();
		// app.api.post( 'app/get_channels', copy_object(args), this.receive_channels.bind(this) );
		
		// use channels in app cache
		this.receive_channels({
			code: 0,
			rows: app.channels,
			list: { length: app.channels.length }
		});
	}
	
	receive_channels(resp) {
		// receive all channels from server, render them sorted
		var self = this;
		var html = '';
		
		if (!resp.rows) resp.rows = [];
		this.channels = resp.rows;
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.notification_channels;
		html += '</div>';
		html += '<div class="box_content table">';
		
		// Column order must match the collapse rules for .channel_grid in responsive.css.
		var grid_opts = {
			id: 't_ech_channels',
			rows: this.channels,
			class: 'data_grid channel_grid',
			grid_template_columns: 'min-content auto auto auto auto auto'
		};
		
		html += this.getBasicGrid( grid_opts, function(item, idx) {
			var actions = [];
			if (app.hasPrivilege('edit_channels')) actions.push( `<button class="link" onClick="$P().edit_channel(${idx})"><b>${config.ui.links.edit}</b></button>` );
			if (app.hasPrivilege('delete_channels')) actions.push( `<button class="link danger" onClick="$P().delete_channel(${idx})"><b>${config.ui.links.delete}</b></button>` );
			
			var tds = [
				'<div class="td_drag_handle" style="cursor:default">' + self.getFormCheckbox({
					checked: item.enabled,
					onChange: '$P().toggle_channel_enabled(this,' + idx + ')'
				}) + '</div>',
				'<b>' + self.getNiceChannel(item, app.hasPrivilege('edit_channels')) + '</b>',
				'<span class="mono">' + item.id + '</span>',
				self.getNiceUser(item.username, app.isAdmin()),
				'<span title="'+self.getNiceDateTimeText(item.created)+'">'+self.getNiceDate(item.created)+'</span>',
				actions.join(' | ')
			];
			
			if (!item.enabled) tds.className = 'disabled';
			return tds;
		} ); // getBasicGrid
		
		html += '</div>'; // box_content
		
		html += '<div class="box_buttons">';
			if (app.hasAnyPrivilege('create_channels', 'edit_channels')) html += `<div class="button phone_collapse" onClick="$P().doFileImportPrompt()"><i class="mdi mdi-cloud-upload-outline">&nbsp;</i><span>${config.ui.buttons.import_file}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().go_history()"><i class="mdi mdi-history">&nbsp;</i><span>${config.ui.buttons.revision_history}</span></div>`;
			if (app.hasPrivilege('create_channels')) html += `<div class="button default" id="btn_new" onClick="$P().do_new_from_list()"><i class="mdi mdi-plus-circle-outline">&nbsp;</i><span>${config.ui.buttons.new_channel}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		this.setupBoxButtonFloater();
		this.addPageDescription();
	}
	
	toggle_channel_enabled(elem, idx) {
		// toggle channel checkbox, actually do the enable/disable here, update row
		var self = this;
		var item = this.channels[idx];
		
		if (config.alt_to_toggle && !app.lastClick.altKey) {
			$(elem).prop('checked', !$(elem).is(':checked'));
			return app.showMessage('warning', 'alt_to_toggle', 8);
		}
		
		item.enabled = !!$(elem).is(':checked');
		
		// Keep the toggle independent of the other channel settings.
		app.api.post( 'app/update_channel', { id: item.id, enabled: item.enabled }, function(resp) {
			if (!self.active) return; // sanity
			
			if (item.enabled) $(elem).closest('ul').removeClass('disabled');
			else $(elem).closest('ul').addClass('disabled');
		} );
	}
	
	do_new_from_list() {
		// start new channel
		this.edit_channel(-1);
	}
	
	edit_channel(idx) {
		// jump to edit sub
		if (idx > -1) Nav.go( '#Channels?sub=edit&id=' + this.channels[idx].id );
		else Nav.go( '#Channels?sub=new' );
	}
	
	delete_channel(idx) {
		// delete channel from search results
		this.channel = this.channels[idx];
		this.show_delete_channel_dialog();
	}
	
	go_history() {
		Nav.go( '#Channels?sub=history' );
	}
	
	gosub_history(args) {
		// show revision history sub-page
		app.setHeaderNav([ 'channel_list', 'channel_revision_history' ]);
		app.setWindowTitle( config.ui.titles.channel_revision_history );
		
		this.goRevisionHistory({
			activityType: 'channels',
			itemKey: 'channel',
			editPageID: 'Channels',
			itemMenu: {
				label: '<i class="icon mdi mdi-bullhorn-outline">&nbsp;</i>' + config.ui.labels.channel_filter,
				options: [['', config.ui.menu_bits.any_channel]].concat( app.channels ),
				default_icon: 'bullhorn-outline'
			}
		});
	}
	
	gosub_new(args) {
		// create new channel
		var html = '';
		app.setWindowTitle('new_channel');
		
		app.setHeaderNav([ 'channel_list', 'new_channel' ]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += config.ui.titles.new_notification_channel;
			html += `<div class="box_subtitle"><a href="#Channels?sub=list">${config.ui.links.back_to_channel_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		this.channel = {
			"id": "",
			"title": "",
			"enabled": true,
			"email": "",
			"users": [],
			"run_event": "",
			"sound": "",
			"max_per_day": 0,
			"notes": ""
		};
		
		html += this.get_channel_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button phone_collapse" onClick="$P().cancel_channel_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
			html += `<div class="button secondary phone_collapse" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save" id="btn_save" onClick="$P().do_new_channel()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.create_channel}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ech_run_event, #fe_ech_icon, #fe_ech_web_hook, #fe_ech_sound') );
		this.updateAddRemoveMe('#fe_ech_email');
		$('#fe_ech_title').focus();
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
	}
	
	cancel_channel_edit() {
		// cancel editing channel and return to list
		$('.button.save').removeClass('primary');
		Nav.go( '#Channels?sub=list' );
	}
	
	do_new_channel(force) {
		// create new channel
		app.clearError();
		var channel = this.get_channel_form_json();
		if (!channel) return; // error
		
		this.channel = channel;
		
		Dialog.showProgress( 1.0, 'create_channel' );
		app.api.post( 'app/create_channel', channel, this.new_channel_finish.bind(this) );
	}
	
	new_channel_finish(resp) {
		// new channel created successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Channels?sub=list');
		app.showMessage('success', 'channel_created');
	}
	
	gosub_edit(args) {
		// edit channel subpage
		this.loading();
		app.api.post( 'app/get_channel', { id: args.id }, this.receive_channel.bind(this), this.fullPageError.bind(this) );
	}
	
	receive_channel(resp) {
		// edit existing channel
		var html = '';
		
		if (this.args.rollback && this.rollbackData) {
			resp.channel = this.rollbackData;
			delete this.rollbackData;
			app.showMessage('info', substitute(config.ui.messages.rollback_draft, { revision: resp.channel.revision }) );
		}
		
		this.channel = resp.channel;
		if (!this.active) return; // sanity
		
		app.setWindowTitle( substitute(config.ui.titles.edit_channel, { title: this.channel.title }) );
		
		app.setHeaderNav([
			'channel_list',
			{ icon: this.channel.icon || 'bullhorn-outline', title: encode_entities(this.channel.title) }
		]);
		
		html += '<div class="box">';
		html += '<div class="box_title">';
			html += `<div class="button icon right secondary" title="${encode_attrib_entities(config.ui.tooltips.revision_history)}" onClick="$P().go_edit_history()"><i class="mdi mdi-history"></i></div>`;
			html += config.ui.titles.edit_channel_details;
			html += `<div class="box_subtitle"><a href="#Channels?sub=list">${config.ui.links.back_to_channel_list}</a></div>`;
		html += '</div>';
		html += '<div class="box_content">';
		
		html += this.get_channel_edit_html();
		
		html += '</div>'; // box_content
		
		// buttons at bottom
		html += '<div class="box_buttons">';
			html += `<div class="button cancel mobile_collapse" onClick="$P().cancel_channel_edit()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.close}</span></div>`;
			html += `<div class="button danger mobile_collapse" onClick="$P().show_delete_channel_dialog()"><i class="mdi mdi-trash-can-outline">&nbsp;</i><span>${config.ui.buttons.delete}</span></div>`;
			html += `<div class="button secondary mobile_collapse" onClick="$P().do_test()"><i class="mdi mdi-test-tube">&nbsp;</i><span>${config.ui.buttons.test}</span></div>`;
			html += `<div class="button secondary mobile_collapse mobile_hide" onClick="$P().do_export()"><i class="mdi mdi-cloud-download-outline">&nbsp;</i><span>${config.ui.buttons.export}</span></div>`;
			html += `<div class="button save phone_collapse" id="btn_save" onClick="$P().do_save_channel()"><i class="mdi mdi-floppy">&nbsp;</i><span>${config.ui.buttons.save_changes}</span></div>`;
		html += '</div>'; // box_buttons
		
		html += '</div>'; // box
		
		this.div.html( html ).buttonize();
		
		MultiSelect.init( this.div.find('select[multiple]') );
		SingleSelect.init( this.div.find('#fe_ech_run_event, #fe_ech_icon, #fe_ech_web_hook, #fe_ech_sound') );
		this.updateAddRemoveMe('#fe_ech_email');
		this.setupBoxButtonFloater();
		this.setupEditTriggers();
		this.checkUserEditWarning('channel');
	}
	
	do_test() {
		// test channel
		var self = this;
		var btn = ['open-in-new', config.ui.buttons.test_channel];
		
		if (this.div.find('.button.save').hasClass('primary')) return app.doError('test_requires_saved_changes');
		
		app.clearError();
		var channel = this.get_channel_form_json();
		if (!channel || !channel.id) return; // error
		
		// privilege check
		if (!app.requirePrivilege('create_events')) return;
		if (!app.requirePrivilege('run_jobs')) return;
		
		if (!app.categories.length) return app.doError('test_no_categories');
		var cat_def = find_object( app.categories, { id: 'general' } ) || app.categories[0];
		
		if (!app.groups.length) return app.doError('test_no_groups');
		var grp_def = find_object( app.groups, { id: 'main' } ) || app.groups[0];
		
		if (!find_object( app.plugins, { id: 'testplug' } )) return app.doError('test_no_plugin');
		
		var html = '';
		html += `<div class="dialog_intro">${config.ui.intros.test_channel}</div>`;
		html += '<div class="dialog_box_content scroll maximize">';
		
		// result
		html += this.getFormRow({
			id: 'd_epd_result',
			content: this.getFormMenuSingle({
				id: 'fe_epd_result',
				value: app.getPref('tap_result') || ''
			})
		});
		
		html += '</div>';
		Dialog.confirm( 'test_channel', html, btn, function(result) {
			if (!result) return;
			app.clearError();
			
			var result = $('#fe_epd_result').val();
			if (!result) return app.badField('#fe_epd_result');
			app.setPref('tap_result', result);
			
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
					{ type: 'channel', enabled: true, condition: "complete", channel_id: channel.id },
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
	
	do_export() {
		// show export dialog
		app.clearError();
		var channel = this.get_channel_form_json();
		if (!channel) return; // error
		
		this.showExportOptions({
			name: config.ui.data_types.channel.name,
			dataType: 'channel',
			api: this.args.id ? 'update_channel' : 'create_channel',
			data: channel
		});
	}
	
	go_edit_history() {
		Nav.go( '#Channels?sub=history&id=' + this.channel.id );
	}
	
	do_save_channel() {
		// save changes to channel
		app.clearError();
		var channel = this.get_channel_form_json();
		if (!channel) return; // error
		
		this.channel = channel;
		
		Dialog.showProgress( 1.0, 'save_channel' );
		app.api.post( 'app/update_channel', channel, this.save_channel_finish.bind(this) );
	}
	
	save_channel_finish(resp) {
		// new channel saved successfully
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		// Nav.go( 'Channels?sub=list' );
		this.triggerSaveComplete();
		app.showMessage('success', 'channel_saved');
	}
	
	get_channel_dependants(channel) {
		// get lists of things that depend on the current channel
		var self = this;
		var flows = {};
		var events = {};
		var cats = {};
		var groups = {};
		var alerts = {};
		
		if (!channel) channel = this.channel;
		
		app.events.forEach( function(event) {
			(event.actions || []).forEach( function(action) {
				if ((action.type == 'channel') && (action.channel_id == channel.id)) {
					if (event.workflow) flows[ event.id ] = 1; else events[ event.id ] = 1;
				}
			} );
			
			if (event.workflow && event.workflow.nodes) event.workflow.nodes.forEach( function(node) {
				if ((node.type == 'action') && node.data && node.data.channel_id && (node.data.channel_id == channel.id)) flows[ event.id ] = 1;
			} );
		} ); // foreach event
		
		app.alerts.forEach( function(alert) {
			if (find_object(alert.actions || [], { type: 'channel', channel_id: channel.id })) alerts[ alert.id ] = 1;
		} );
		
		// categories
		app.categories.forEach( function(cat) {
			(cat.actions || []).forEach( function(action) {
				if ((action.type == 'channel') && (action.channel_id == channel.id)) cats[ cat.id ] = 1;
			} );
		} );
		
		// groups
		app.groups.forEach( function(group) {
			(group.alert_actions || []).forEach( function(action) {
				if ((action.type == 'channel') && (action.channel_id == channel.id)) groups[ group.id ] = 1;
			} );
		} );
		
		var info = {
			events: Object.keys(events),
			workflows: Object.keys(flows),
			categories: Object.keys(cats),
			groups: Object.keys(groups),
			alerts: Object.keys(alerts)
		};
		
		if (!info.events.length && !info.workflows.length && !info.categories.length && !info.groups.length && !info.alerts.length) return false;
		else return info;
	}
	
	show_delete_channel_dialog() {
		// show dialog confirming channel delete action
		var self = this;
		var title = encode_entities(this.channel.title);
		
		var deps = this.get_channel_dependants();
		if (!deps) {
			// no changes, show simple prompt
			var message = substitute(config.ui.messages.channel_delete_confirm, { title });
			Dialog.confirmDanger( 'delete_channel', message, ['trash-can', config.ui.buttons.delete_confirm], function(result) {
				if (result) {
					Dialog.showProgress( 1.0, 'delete_channel' );
					app.api.post( 'app/delete_channel', self.channel, self.delete_channel_finish.bind(self) );
				}
			} );
			return;
		}
		
		// show user a summary of channel's dependants
		var dependants = marked.parse(this.get_plugin_deps_markdown(deps), config.ui.marked_config);
		var html = '';
		
		html += '<div class="code_viewer scroll_shadows">';
		html += '<div class="markdown-body">';
		
		html += substitute(config.ui.messages.channel_delete_dependants, { title, dependants });
		
		html += '</div>'; // markdown-body
		html += '</div>'; // code_viewer
		
		var buttons_html = "";
		buttons_html += `<div class="button mobile_collapse" onClick="Dialog.hide()"><i class="mdi mdi-close-circle-outline">&nbsp;</i><span>${config.ui.buttons.cancel}</span></div>`;
		buttons_html += `<div class="button delete" onClick="Dialog.confirm_click(true)"><i class="mdi mdi-trash-can">&nbsp;</i>${config.ui.buttons.confirm_delete}</div>`;
		
		Dialog.showSimpleDialog('<span class="danger">' + config.ui.titles.delete_channel + '</span>', html, buttons_html);
		
		// special mode for key capture
		Dialog.active = 'editor';
		Dialog.confirm_callback = function(result) { 
			if (!result) return;
			Dialog.showProgress( 1.0, 'delete_channel' );
			app.api.post( 'app/delete_channel', self.channel, self.delete_channel_finish.bind(self) );
		};
		
		self.highlightCodeBlocks('#dialog .markdown-body');
	}
	
	delete_channel_finish(resp) {
		// finished deleting channel
		app.cacheBust = hires_time_now();
		Dialog.hideProgress();
		if (!this.active) return; // sanity
		
		$('.button.save').removeClass('primary');
		Nav.go('Channels?sub=list', 'force');
		app.showMessage('success', substitute(config.ui.messages.channel_deleted, { title: encode_entities(this.channel.title) }) );
	}
	
	getNiceSounds() {
		// get nice list of sounds suitable for menu
		return app.sounds.map( function(filename) {
			return { id: filename, title: toTitleCase( filename.replace(/\.\w+$/, '').replace(/-/g, ' ') ) };
		} );
	}
	
	playCurrentSound() {
		// play current sound if one is selected
		var sound = this.div.find('#fe_ech_sound').val();
		if (sound) app.playSound(sound);
	}
	
	get_channel_edit_html() {
		// get html for editing an channel (or creating a new one)
		var html = '';
		var channel = this.channel;
		
		if (channel.id) {
			// channel id
			html += this.getFormRow({
				id: 'd_ech_id',
				content: this.getFormText({
					id: 'fe_ech_id',
					class: 'monospace',
					spellcheck: 'false',
					disabled: 'disabled',
					value: channel.id
				}),
				suffix: this.getFormIDCopier()
			});
		}
		
		// title
		html += this.getFormRow({
			id: 'd_ech_title',
			content: this.getFormText({
				id: 'fe_ech_title',
				spellcheck: 'false',
				value: channel.title
			})
		});
		
		// enabled
		html += this.getFormRow({
			id: 'd_ech_enabled',
			content: this.getFormCheckbox({
				id: 'fe_ech_enabled',
				checked: channel.enabled
			})
		});
		
		// icon
		html += this.getFormRow({
			id: 'd_ech_icon',
			content: this.getFormMenuSingle({
				id: 'fe_ech_icon',
				options: [['', config.ui.menu_bits.generic_none]].concat( iconFontNames.map( function(name) { return { id: name, title: name, icon: name }; } ) ),
				value: channel.icon || '',
				// 'data-shrinkwrap': 1
			})
		});
		
		// users
		html += this.getFormRow({
			id: 'd_ech_users',
			content: this.getFormMenuMulti({
				id: 'fe_ech_users',
				options: app.users.map( function(user) {
					return { id: user.username, title: user.full_name, icon: user.icon || '' };
				} ),
				values: channel.users || [],
				default_icon: 'account',
				'data-hold': 1,
				'data-private': 1
				// 'data-shrinkwrap': 1
			})
		});
		
		// email
		html += this.getFormRow({
			id: 'd_ech_email',
			content: this.getFormText({
				id: 'fe_ech_email',
				// type: 'email',
				spellcheck: 'false',
				value: channel.email,
				onChange: '$P().updateAddRemoveMe(this)',
				'data-private': ''
			}),
			suffix: '<div class="form_suffix_icon mdi" title="" onClick="$P().addRemoveMe(this)"></div>'
		});
		
		// web hook
		html += this.getFormRow({
			id: 'd_ech_web_hook',
			content: this.getFormMenuSingle({
				id: 'fe_ech_web_hook',
				options: [['', config.ui.menu_bits.generic_none]].concat( app.web_hooks ),
				value: channel.web_hook,
				default_icon: 'webhook'
			})
		});
		
		// run event
		html += this.getFormRow({
			id: 'd_ech_run_event',
			content: this.getFormMenuSingle({
				id: 'fe_ech_run_event',
				options: [['', config.ui.menu_bits.generic_none]].concat( this.getCategorizedEvents() ),
				value: channel.run_event,
				default_icon: 'calendar-clock'
			})
		});
		
		// play sound
		html += this.getFormRow({
			id: 'd_ech_sound',
			content: this.getFormMenuSingle({
				id: 'fe_ech_sound',
				options: [['', config.ui.menu_bits.generic_none]].concat( this.getNiceSounds() ),
				value: channel.sound || '',
				default_icon: 'volume-high',
				onChange: '$P().playCurrentSound()'
			}),
			suffix: `<div class="form_suffix_icon mdi mdi-play-circle-outline" title="${encode_attrib_entities(config.ui.tooltips.preview_sound)}" onClick="$P().playCurrentSound()" onMouseDown="event.preventDefault();"></div>`
		});
		
		// max per day
		html += this.getFormRow({
			id: 'd_ech_max_per_day',
			content: this.getFormText({
				id: 'fe_ech_max_per_day',
				type: 'number',
				// class: 'monospace',
				spellcheck: 'false',
				maxlength: 5,
				min: 0,
				max: 9999999,
				value: channel.max_per_day || 0
			})
		});
		
		// notes
		html += this.getFormRow({
			id: 'd_ech_notes',
			content: this.getFormTextarea({
				id: 'fe_ech_notes',
				rows: 5,
				value: channel.notes
			})
		});
		
		return html;
	}
	
	get_channel_form_json() {
		// get api key elements from form, used for new or edit
		var channel = this.channel;
		
		channel.title = $('#fe_ech_title').val().trim();
		channel.enabled = $('#fe_ech_enabled').is(':checked') ? true : false;
		channel.icon = $('#fe_ech_icon').val();
		channel.users = $('#fe_ech_users').val();
		channel.email = $('#fe_ech_email').val();
		channel.web_hook = $('#fe_ech_web_hook').val();
		channel.run_event = $('#fe_ech_run_event').val();
		channel.sound = $('#fe_ech_sound').val();
		// A blank daily limit means unlimited.  Preserve fractions for validation.
		channel.max_per_day = Number( $('#fe_ech_max_per_day').val() );
		channel.notes = $('#fe_ech_notes').val();
		
		if (!channel.title.length) {
			return app.badField('#fe_ech_title');
		}
		
		return channel;
	}
	
	onDataUpdate(key, data) {
		// refresh list if channels were updated
		if ((key == 'channels') && (this.args.sub == 'list')) this.gosub_list(this.args);
	}
	
	onDeactivate(new_id, anchor) {
		// called when page is deactivated
		
		// check for changes on specific subs, with some sanity checks first
		if (this.hasUnsavedChanges()) {
			this.showNavLeaveConfirm( anchor );
			return false;
		}
		
		this.cleanupRevHistory();
		this.cleanupBoxButtonFloater();
		this.div.html( '' );
		return true;
	}
	
};
